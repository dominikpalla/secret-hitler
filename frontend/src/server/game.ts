/**
 * The rules of the game. A TypeScript port of the Java backend
 * (`SecretHitlerGame`, `Board`, `Deck` and `Player`), so that a game can run in
 * the browser of the player who created the lobby.
 *
 * Everything here is plain data plus functions on it, so a running game can be
 * saved with `JSON.stringify` and brought back with `SecretHitlerGame.restore`.
 */
import { LobbyState, PolicyType, Role } from "../types";

/** Number of fascists (without Hitler), indexed by the number of players. */
export const NUM_FASCISTS_FOR_PLAYERS = [-1, -1, -1, -1, -1, 1, 1, 2, 2, 3, 3];
export const NUM_FASCIST_POLICIES = 11;
export const NUM_LIBERAL_POLICIES = 6;
export const MIN_PLAYERS = 5;
export const MAX_PLAYERS = 10;

const MAX_FAILED_ELECTIONS = 3;
const MIN_DRAW_DECK_SIZE = 3;
export const PRESIDENT_DRAW_SIZE = 3;
const FASCIST_POLICIES_TO_WIN = 6;
const LIBERAL_POLICIES_TO_WIN = 5;
/** Fascist policies required before electing Hitler chancellor wins the game. */
const MIN_POLICIES_FOR_CHANCELLOR_VICTORY = 3;

/** A command that is not allowed right now. The game is left unchanged. */
export class RuleError extends Error {
  constructor(message: string) {
    super(message);
    Object.setPrototypeOf(this, RuleError.prototype);
  }
}

export type GamePlayer = {
  username: string;
  identity: Role;
  alive: boolean;
  investigated: boolean;
  isCpu: boolean;
};

export const isFascist = (player: GamePlayer) => player.identity !== Role.LIBERAL;

/** In small games, the only fascist knows who Hitler is. */
export const doFascistsKnowHitler = (playerCount: number) => playerCount <= 6;

/**
 * Whether a player knows who another player is from the start of the game.
 * Hitler knows all fascists and the fascists know each other, but in bigger
 * games they do not know which of the others is Hitler.
 */
export const knowsIdentity = (
  me: GamePlayer,
  other: GamePlayer,
  playerCount: number
) =>
  me === other ||
  (isFascist(me) &&
    (other.identity === Role.FASCIST ||
      (other.identity === Role.HITLER && doFascistsKnowHitler(playerCount))));

/** A random integer in [0, max), from the browser's cryptographic generator. */
export function randomInt(max: number): number {
  const limit = Math.floor(0x100000000 / max) * max;
  const buffer = new Uint32Array(1);
  do {
    crypto.getRandomValues(buffer);
  } while (buffer[0] >= limit);
  return buffer[0] % max;
}

export function shuffle<T>(items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/** The power that enacting the given number of fascist policies activates. */
function getActivatedPower(playerCount: number, fascistPolicies: number) {
  switch (fascistPolicies) {
    case 1:
      return playerCount >= 9 ? LobbyState.PP_INVESTIGATE : null;
    case 2:
      return playerCount >= 7 ? LobbyState.PP_INVESTIGATE : null;
    case 3:
      return playerCount >= 7 ? LobbyState.PP_ELECTION : LobbyState.PP_PEEK;
    case 4:
    case 5:
      return LobbyState.PP_EXECUTION;
    default:
      return null;
  }
}

export class SecretHitlerGame {
  players: GamePlayer[] = [];
  /** The first item is the top of the deck. */
  draw: PolicyType[] = [];
  discard: PolicyType[] = [];
  fascistPolicies = 0;
  liberalPolicies = 0;
  electionTracker = 0;
  round = 1;
  state: LobbyState = LobbyState.CHANCELLOR_NOMINATION;
  lastState: LobbyState = LobbyState.SETUP;
  currentPresident = "";
  currentChancellor: string | null = null;
  /** The last president and chancellor that were voted into office. */
  lastPresident: string | null = null;
  lastChancellor: string | null = null;
  lastEnactedPolicy: PolicyType = PolicyType.FASCIST;
  /** Who continues the normal order after a special election. */
  nextPresident: string | null = null;
  /** The player chosen by a special election to be the next president. */
  electedPresident: string | null = null;
  /** The player targeted by the last presidential power. */
  target: string | null = null;
  /** The party the last investigation revealed to the president. */
  investigation: PolicyType | null = null;
  legislativePolicies: PolicyType[] = [];
  didElectionTrackerAdvance = false;
  didVetoOccurThisTurn = false;
  votes: Record<string, boolean> = {};

  constructor(usernames: string[]) {
    if (usernames.length === 0) {
      return; // Used by restore().
    }
    if (usernames.length < MIN_PLAYERS || usernames.length > MAX_PLAYERS) {
      throw new RuleError(
        `A game needs ${MIN_PLAYERS} to ${MAX_PLAYERS} players (${usernames.length} provided).`
      );
    }
    const roles: Role[] = usernames.map((_name, i) => {
      if (i === 0) {
        return Role.HITLER;
      }
      return i <= NUM_FASCISTS_FOR_PLAYERS[usernames.length]
        ? Role.FASCIST
        : Role.LIBERAL;
    });
    shuffle(roles);
    this.players = usernames.map((username, i) => ({
      username,
      identity: roles[i],
      alive: true,
      investigated: false,
      isCpu: false,
    }));
    for (let i = 0; i < NUM_FASCIST_POLICIES; i++) {
      this.draw.push(PolicyType.FASCIST);
    }
    for (let i = 0; i < NUM_LIBERAL_POLICIES; i++) {
      this.draw.push(PolicyType.LIBERAL);
    }
    shuffle(this.draw);
    this.currentPresident = usernames[0];
  }

  static restore(saved: any): SecretHitlerGame {
    return Object.assign(new SecretHitlerGame([]), saved);
  }

  /////////////////// Observers

  hasPlayer(username: string): boolean {
    return this.players.some((player) => player.username === username);
  }

  getPlayer(username: string): GamePlayer {
    const player = this.players.find((p) => p.username === username);
    if (!player) {
      throw new RuleError(`Player ${username} does not exist.`);
    }
    return player;
  }

  getLivingPlayerCount(): number {
    return this.players.filter((player) => player.alive).length;
  }

  hasPlayerVoted(username: string): boolean {
    return Object.prototype.hasOwnProperty.call(this.votes, username);
  }

  hasGameFinished(): boolean {
    return (
      this.state === LobbyState.FASCIST_VICTORY_ELECTION ||
      this.state === LobbyState.FASCIST_VICTORY_POLICY ||
      this.state === LobbyState.LIBERAL_VICTORY_EXECUTION ||
      this.state === LobbyState.LIBERAL_VICTORY_POLICY
    );
  }

  private setState(state: LobbyState) {
    this.lastState = this.state;
    this.state = state;
  }

  private expectState(state: LobbyState, action: string) {
    if (this.state !== state) {
      throw new RuleError(`Cannot ${action} in the state ${this.state}.`);
    }
  }

  private getLivingTarget(username: string): GamePlayer {
    const player = this.getPlayer(username);
    if (!player.alive) {
      throw new RuleError(`Player ${username} is not alive.`);
    }
    return player;
  }

  private shuffleDiscardIntoDraw() {
    this.draw = shuffle(this.draw.concat(this.discard));
    this.discard = [];
  }

  /////////////////// Nomination and voting

  nominateChancellor(username: string) {
    this.expectState(LobbyState.CHANCELLOR_NOMINATION, "nominate a chancellor");
    this.getLivingTarget(username);
    if (
      username === this.lastChancellor ||
      (username === this.lastPresident && this.getLivingPlayerCount() > 5)
    ) {
      throw new RuleError("Cannot elect chancellor that was previously in office.");
    }
    if (username === this.currentPresident) {
      throw new RuleError("President cannot choose themselves as chancellor.");
    }
    this.didElectionTrackerAdvance = false;
    this.currentChancellor = username;
    this.votes = {};
    this.setState(LobbyState.CHANCELLOR_VOTING);
  }

  registerVote(username: string, vote: boolean) {
    this.expectState(LobbyState.CHANCELLOR_VOTING, "vote");
    this.getLivingTarget(username);
    if (this.hasPlayerVoted(username)) {
      throw new RuleError(`Player ${username} cannot vote twice.`);
    }
    this.votes[username] = vote;

    const voters = this.players.filter((player) => player.alive);
    if (!voters.every((player) => this.hasPlayerVoted(player.username))) {
      return;
    }
    const yesVotes = voters.filter((player) => this.votes[player.username]);
    if (yesVotes.length * 2 <= voters.length) {
      this.advanceElectionTracker();
      return;
    }
    this.lastChancellor = this.currentChancellor;
    this.lastPresident = this.currentPresident;
    if (
      this.getPlayer(this.currentChancellor!).identity === Role.HITLER &&
      this.fascistPolicies >= MIN_POLICIES_FOR_CHANCELLOR_VICTORY
    ) {
      this.setState(LobbyState.FASCIST_VICTORY_ELECTION);
    } else {
      this.startLegislativeSession();
    }
  }

  private advanceElectionTracker() {
    this.didElectionTrackerAdvance = true;
    this.electionTracker++;
    if (this.electionTracker < MAX_FAILED_ELECTIONS) {
      this.setState(LobbyState.POST_LEGISLATIVE);
      return;
    }
    if (this.draw.length < MIN_DRAW_DECK_SIZE) {
      this.shuffleDiscardIntoDraw();
    }
    this.enactPolicy(this.draw.shift()!);
  }

  /////////////////// Legislative session

  private startLegislativeSession() {
    if (this.draw.length < MIN_DRAW_DECK_SIZE) {
      this.shuffleDiscardIntoDraw();
    }
    this.legislativePolicies = this.draw.splice(0, PRESIDENT_DRAW_SIZE);
    this.setState(LobbyState.LEGISLATIVE_PRESIDENT);
  }

  private takeLegislativePolicy(index: number): PolicyType {
    if (!Number.isInteger(index) || !this.legislativePolicies[index]) {
      throw new RuleError(`There is no policy at the index ${index}.`);
    }
    return this.legislativePolicies.splice(index, 1)[0];
  }

  presidentDiscardPolicy(index: number) {
    this.expectState(LobbyState.LEGISLATIVE_PRESIDENT, "discard a policy");
    this.discard.unshift(this.takeLegislativePolicy(index));
    this.setState(LobbyState.LEGISLATIVE_CHANCELLOR);
  }

  chancellorEnactPolicy(index: number) {
    this.expectState(LobbyState.LEGISLATIVE_CHANCELLOR, "enact a policy");
    const policy = this.takeLegislativePolicy(index);
    this.discard.unshift(...this.legislativePolicies);
    this.legislativePolicies = [];
    this.didVetoOccurThisTurn = false;
    this.enactPolicy(policy);
  }

  chancellorVeto() {
    this.expectState(LobbyState.LEGISLATIVE_CHANCELLOR, "veto");
    if (this.fascistPolicies !== 5) {
      throw new RuleError("Cannot veto before 5 fascist policies are enacted.");
    }
    if (this.didVetoOccurThisTurn) {
      throw new RuleError("Cannot veto again once veto is denied.");
    }
    this.didVetoOccurThisTurn = true;
    this.setState(LobbyState.LEGISLATIVE_PRESIDENT_VETO);
  }

  presidentialVeto(approved: boolean) {
    this.expectState(LobbyState.LEGISLATIVE_PRESIDENT_VETO, "decide on a veto");
    if (approved) {
      this.discard.unshift(...this.legislativePolicies);
      this.legislativePolicies = [];
      this.didVetoOccurThisTurn = false;
      this.advanceElectionTracker();
    } else {
      this.setState(LobbyState.LEGISLATIVE_CHANCELLOR);
    }
  }

  private enactPolicy(policy: PolicyType) {
    if (policy === PolicyType.FASCIST) {
      this.fascistPolicies++;
    } else {
      this.liberalPolicies++;
    }
    this.electionTracker = 0;
    this.lastEnactedPolicy = policy;
    if (this.draw.length < MIN_DRAW_DECK_SIZE) {
      this.shuffleDiscardIntoDraw();
    }

    if (this.didElectionTrackerAdvance) {
      // A policy enacted by the election tracker resets the term limits.
      this.lastChancellor = null;
      this.lastPresident = null;
    }
    if (this.fascistPolicies >= FASCIST_POLICIES_TO_WIN) {
      this.setState(LobbyState.FASCIST_VICTORY_POLICY);
    } else if (this.liberalPolicies >= LIBERAL_POLICIES_TO_WIN) {
      this.setState(LobbyState.LIBERAL_VICTORY_POLICY);
    } else {
      // Presidential powers are ignored if the election tracker enacted this.
      const power =
        policy === PolicyType.FASCIST && !this.didElectionTrackerAdvance
          ? getActivatedPower(this.players.length, this.fascistPolicies)
          : null;
      this.setState(power || LobbyState.POST_LEGISLATIVE);
    }
  }

  /////////////////// Presidential powers

  getPeek(): PolicyType[] {
    this.expectState(LobbyState.PP_PEEK, "peek");
    return this.draw.slice(0, 3);
  }

  endPeek() {
    this.expectState(LobbyState.PP_PEEK, "end the peek");
    this.setState(LobbyState.POST_LEGISLATIVE);
  }

  /** Reveals the party (not the role) of a player. */
  investigatePlayer(username: string): PolicyType {
    this.expectState(LobbyState.PP_INVESTIGATE, "investigate a player");
    const player = this.getLivingTarget(username);
    if (player.investigated) {
      throw new RuleError(`Cannot investigate ${username} twice.`);
    }
    if (username === this.currentPresident) {
      throw new RuleError("President cannot investigate themselves.");
    }
    this.target = username;
    player.investigated = true;
    this.investigation = isFascist(player)
      ? PolicyType.FASCIST
      : PolicyType.LIBERAL;
    this.setState(LobbyState.POST_LEGISLATIVE);
    return this.investigation;
  }

  executePlayer(username: string) {
    this.expectState(LobbyState.PP_EXECUTION, "execute a player");
    const player = this.getLivingTarget(username);
    if (username === this.currentPresident) {
      throw new RuleError("President cannot execute themselves.");
    }
    this.target = username;
    player.alive = false;
    this.setState(
      player.identity === Role.HITLER
        ? LobbyState.LIBERAL_VICTORY_EXECUTION
        : LobbyState.POST_LEGISLATIVE
    );
  }

  electNextPresident(username: string) {
    this.expectState(LobbyState.PP_ELECTION, "hold a special election");
    this.getLivingTarget(username);
    if (username === this.currentPresident) {
      throw new RuleError("President cannot elect themselves.");
    }
    this.target = username;
    this.nextPresident = this.getNextLivingPlayer(this.currentPresident);
    this.electedPresident = username;
    this.setState(LobbyState.POST_LEGISLATIVE);
  }

  /////////////////// End of term

  private getNextLivingPlayer(username: string): string {
    const start = this.players.findIndex((p) => p.username === username);
    for (let i = 1; i <= this.players.length; i++) {
      const player = this.players[(start + i) % this.players.length];
      if (player.alive) {
        return player.username;
      }
    }
    return username;
  }

  endPresidentialTerm() {
    this.expectState(LobbyState.POST_LEGISLATIVE, "end the term");
    if (this.electedPresident !== null) {
      this.currentPresident = this.electedPresident;
      this.electedPresident = null;
    } else if (this.nextPresident !== null) {
      // The special election is over, so return to the normal order.
      this.currentPresident = this.getPlayer(this.nextPresident).alive
        ? this.nextPresident
        : this.getNextLivingPlayer(this.nextPresident);
      this.nextPresident = null;
    } else {
      this.currentPresident = this.getNextLivingPlayer(this.currentPresident);
    }
    this.currentChancellor = null;
    this.investigation = null;
    this.setState(LobbyState.CHANCELLOR_NOMINATION);
    this.round++;
  }
}
