/**
 * A bot. A TypeScript port of `CpuPlayer` from the Java backend, with the same
 * weights and decisions.
 */
import { LobbyState, PolicyType, Role } from "../types";
import {
  doFascistsKnowHitler,
  GamePlayer,
  isFascist,
  knowsIdentity,
  PRESIDENT_DRAW_SIZE,
  randomInt,
  SecretHitlerGame,
} from "./game";

const MAX_REPUTATION = 5;

const canHitlerWinByElection = (game: SecretHitlerGame) =>
  game.fascistPolicies >= 3;
const areFascistsInDanger = (game: SecretHitlerGame) =>
  game.liberalPolicies >= 4;

export default class CpuPlayer {
  name: string;
  lastUpdatedRound: number;
  playerReputation: Record<string, number> = {};
  knownPlayerRoles: Record<string, Role> = {};
  /** What this bot, as a president, last handed over to the chancellor. */
  chancellorChoices: PolicyType[] = [];

  /** Bots may also take over the seat of a player in the middle of a game. */
  constructor(name: string, game: SecretHitlerGame) {
    this.name = name;
    this.lastUpdatedRound = game.round;
    const me = game.getPlayer(name);
    me.isCpu = true;
    // Whoever knows all fascists also knows who the liberals are.
    const knowsEverybody =
      me.identity === Role.HITLER ||
      (me.identity === Role.FASCIST && doFascistsKnowHitler(game.players.length));
    game.players.forEach((player) => {
      this.playerReputation[player.username] = 0;
      if (
        knowsEverybody ||
        knowsIdentity(me, player, game.players.length)
      ) {
        this.knownPlayerRoles[player.username] = player.identity;
      }
    });
  }

  static restore(saved: any): CpuPlayer {
    return Object.assign(Object.create(CpuPlayer.prototype), saved);
  }

  private updateReputation(name: string, change: number) {
    const reputation = this.playerReputation[name] + change;
    this.playerReputation[name] = Math.min(
      Math.max(reputation, -MAX_REPUTATION),
      MAX_REPUTATION
    );
  }

  /** Lets the bot judge the other players by the last legislative session. */
  update(game: SecretHitlerGame) {
    if (
      game.round <= this.lastUpdatedRound ||
      game.state !== LobbyState.POST_LEGISLATIVE ||
      game.didElectionTrackerAdvance ||
      !game.currentChancellor
    ) {
      return;
    }
    const president = game.currentPresident;
    const chancellor = game.currentChancellor;
    const wasLiberal = game.lastEnactedPolicy === PolicyType.LIBERAL;
    if (this.name === president) {
      const [first, second] = this.chancellorChoices;
      if (first !== second) {
        // We tested the chancellor. Did they pass?
        this.updateReputation(chancellor, wasLiberal ? 3 : -3);
      }
    } else if (this.name !== chancellor) {
      this.updateReputation(president, wasLiberal ? 1 : -1);
      this.updateReputation(chancellor, wasLiberal ? 1 : -1);
    }
    this.lastUpdatedRound = game.round;
  }

  /** Makes a move if the game waits for this bot. Returns whether it did. */
  act(game: SecretHitlerGame): boolean {
    const me = game.getPlayer(this.name);
    if (!me.alive) {
      return false;
    }
    if (game.state === LobbyState.CHANCELLOR_VOTING) {
      return this.vote(game, me);
    }
    if (game.state === LobbyState.LEGISLATIVE_CHANCELLOR) {
      return this.enact(game, me);
    }
    if (game.currentPresident !== this.name) {
      return false;
    }
    switch (game.state) {
      case LobbyState.CHANCELLOR_NOMINATION:
        this.nominate(game, me);
        return true;
      case LobbyState.LEGISLATIVE_PRESIDENT:
        this.discard(game, me);
        return true;
      case LobbyState.LEGISLATIVE_PRESIDENT_VETO:
        this.decideVeto(game, me);
        return true;
      case LobbyState.PP_PEEK:
        game.endPeek();
        return true;
      case LobbyState.PP_INVESTIGATE:
        this.investigate(game, me);
        return true;
      case LobbyState.PP_EXECUTION:
        this.execute(game, me);
        return true;
      case LobbyState.PP_ELECTION:
        this.electPresident(game, me);
        return true;
      case LobbyState.POST_LEGISLATIVE:
        game.endPresidentialTerm();
        return true;
      default:
        return false;
    }
  }

  private getOtherLivingPlayers(game: SecretHitlerGame): GamePlayer[] {
    return game.players.filter((p) => p.alive && p.username !== this.name);
  }

  private nominate(game: SecretHitlerGame, me: GamePlayer) {
    const candidates = this.getOtherLivingPlayers(game).filter(
      ({ username }) =>
        username !== game.lastChancellor &&
        (username !== game.lastPresident || game.getLivingPlayerCount() <= 5)
    );
    const canHitlerWin = canHitlerWinByElection(game);
    let choice: string;
    if (me.identity === Role.FASCIST) {
      choice = canHitlerWin
        ? this.choosePlayer(candidates, 0.35, 1.5, 0.15, 0.05)
        : this.choosePlayer(candidates, 1, 0.25, 0.5, 0.25);
    } else if (me.identity === Role.HITLER) {
      choice = this.choosePlayer(candidates, 0.5, 0, 1, 0.25);
    } else {
      choice = this.choosePlayer(candidates, 0.01, 0, 1, canHitlerWin ? 0.05 : 0.1);
    }
    game.nominateChancellor(choice);
  }

  private getReputation(name: string): number {
    switch (this.knownPlayerRoles[name]) {
      case undefined:
        return this.playerReputation[name];
      case Role.LIBERAL:
        return MAX_REPUTATION;
      default:
        return -MAX_REPUTATION;
    }
  }

  private vote(game: SecretHitlerGame, me: GamePlayer): boolean {
    if (game.hasPlayerVoted(this.name)) {
      return false;
    }
    const president = game.currentPresident;
    const chancellor = game.currentChancellor!;
    let presidentRep = this.getReputation(president);
    let chancellorRep = this.getReputation(chancellor);
    if (me.identity === Role.HITLER) {
      // Hitler treats themselves as though they were liberal.
      if (president === this.name) {
        presidentRep = MAX_REPUTATION;
      } else if (chancellor === this.name) {
        chancellorRep = MAX_REPUTATION;
      }
    }
    const combinedRep = presidentRep + chancellorRep;
    const canHitlerWin = canHitlerWinByElection(game);
    const fascistsInDanger = areFascistsInDanger(game);
    // The combined reputation in the range [0, 1].
    const t = (combinedRep + 2 * MAX_REPUTATION) / (4 * MAX_REPUTATION);

    let yesProbability: number;
    if (
      isFascist(me) &&
      canHitlerWin &&
      this.knownPlayerRoles[chancellor] === Role.HITLER
    ) {
      yesProbability = 0.99;
    } else if (
      me.identity === Role.FASCIST ||
      (me.identity === Role.HITLER && fascistsInDanger)
    ) {
      yesProbability = fascistsInDanger
        ? t * 0.25 + (1 - t) * 0.9
        : t * 0.6 + (1 - t) * 0.8;
    } else {
      const minIndividualRep = canHitlerWin ? -2 : -3;
      const minCombinedRep = canHitlerWin ? -1 : -2;
      const isUntrustworthy =
        presidentRep < minIndividualRep ||
        chancellorRep < minIndividualRep ||
        combinedRep < minCombinedRep;
      yesProbability = isUntrustworthy ? 0.05 : 2 * t - t * t;
    }
    game.registerVote(this.name, Math.random() <= yesProbability);
    return true;
  }

  private discard(game: SecretHitlerGame, me: GamePlayer) {
    const policies = game.legislativePolicies;
    const fascistCount = policies.filter((p) => p === PolicyType.FASCIST).length;
    const random = randomInt(PRESIDENT_DRAW_SIZE);
    let index = 0;
    if (fascistCount === 1 || fascistCount === 2) {
      if (me.identity === Role.FASCIST) {
        index = policies.indexOf(PolicyType.LIBERAL);
      } else if (me.identity === Role.HITLER) {
        index = areFascistsInDanger(game)
          ? policies.indexOf(PolicyType.LIBERAL)
          : random;
      } else {
        // Liberals only give the chancellor a choice to test them.
        index =
          fascistCount === 2 || game.fascistPolicies >= 5
            ? policies.indexOf(PolicyType.FASCIST)
            : random;
      }
    }
    this.chancellorChoices = policies.filter((_policy, i) => i !== index);
    game.presidentDiscardPolicy(index);
  }

  private enact(game: SecretHitlerGame, me: GamePlayer): boolean {
    if (game.currentChancellor !== this.name) {
      return false;
    }
    const [first, second] = game.legislativePolicies;
    if (first === second) {
      const presidentRole = this.knownPlayerRoles[game.currentPresident];
      const wantsVeto =
        me.identity === Role.LIBERAL
          ? first === PolicyType.FASCIST
          : first === PolicyType.LIBERAL &&
            (presidentRole === Role.HITLER || presidentRole === Role.FASCIST);
      if (wantsVeto && game.fascistPolicies === 5 && !game.didVetoOccurThisTurn) {
        game.chancellorVeto();
      } else {
        game.chancellorEnactPolicy(0);
      }
      return true;
    }
    const wantsFascist =
      me.identity === Role.FASCIST ||
      (me.identity === Role.HITLER && areFascistsInDanger(game));
    game.chancellorEnactPolicy(
      game.legislativePolicies.indexOf(
        wantsFascist ? PolicyType.FASCIST : PolicyType.LIBERAL
      )
    );
    return true;
  }

  private decideVeto(game: SecretHitlerGame, me: GamePlayer) {
    const [first, second] = game.legislativePolicies;
    const chancellor = game.currentChancellor!;
    if (first !== second) {
      // The chancellor has a choice, so there is no reason to veto.
      this.updateReputation(chancellor, -1);
      game.presidentialVeto(false);
    } else if (me.identity === Role.LIBERAL) {
      const approve = first === PolicyType.FASCIST;
      this.updateReputation(chancellor, approve ? 4 : -4);
      game.presidentialVeto(approve);
    } else {
      game.presidentialVeto(first === PolicyType.LIBERAL);
    }
  }

  private investigate(game: SecretHitlerGame, me: GamePlayer) {
    const candidates = this.getOtherLivingPlayers(game).filter(
      (player) => !player.investigated
    );
    const target =
      me.identity === Role.LIBERAL
        ? this.choosePlayer(candidates, 1, 0, -0.4, 0.5)
        : this.choosePlayer(candidates, 1, 1, 1, 0.5);
    const party = game.investigatePlayer(target);
    if (this.knownPlayerRoles[target] === undefined) {
      // Fascists know each other, so any other member of the party is Hitler.
      const fascist = me.identity === Role.FASCIST ? Role.HITLER : Role.FASCIST;
      this.knownPlayerRoles[target] =
        party === PolicyType.FASCIST ? fascist : Role.LIBERAL;
    }
  }

  private execute(game: SecretHitlerGame, me: GamePlayer) {
    const others = this.getOtherLivingPlayers(game);
    if (me.identity === Role.LIBERAL) {
      game.executePlayer(this.choosePlayer(others, 1, 1, -0.4, 0));
    } else {
      // Fascists never execute a player they know to be Hitler.
      const candidates = others.filter(
        ({ username }) => this.knownPlayerRoles[username] !== Role.HITLER
      );
      game.executePlayer(this.choosePlayer(candidates, 0.5, 0, 1, 0));
    }
  }

  private electPresident(game: SecretHitlerGame, me: GamePlayer) {
    const others = this.getOtherLivingPlayers(game);
    game.electNextPresident(
      me.identity === Role.LIBERAL
        ? this.choosePlayer(others, -0.8, 0, 1, 0.5)
        : this.choosePlayer(others, 1, 1, 0.5, 0.5)
    );
  }

  /**
   * Chooses a random player. Each weight applies to players with that role; for
   * unknown roles, it is interpolated by reputation. Human players get the bias.
   */
  choosePlayer(
    candidates: GamePlayer[],
    fascistWeight: number,
    hitlerWeight: number,
    liberalWeight: number,
    userBias: number
  ): string {
    let total = 0;
    const thresholds = candidates.map((player) => {
      let weight: number;
      switch (this.knownPlayerRoles[player.username]) {
        case Role.FASCIST:
          weight = fascistWeight;
          break;
        case Role.HITLER:
          weight = hitlerWeight;
          break;
        case Role.LIBERAL:
          weight = liberalWeight;
          break;
        default:
          const reputation = this.playerReputation[player.username];
          const t = (reputation + MAX_REPUTATION) / (2 * MAX_REPUTATION);
          weight = t * liberalWeight + (1 - t) * fascistWeight;
      }
      weight += player.isCpu ? 0 : userBias;
      if (weight < 0.000001) {
        return -1; // Never chosen, unless there is nobody else.
      }
      total += weight;
      return total;
    });
    // As in the original, the roll is out of the number of candidates rather
    // than the total weight, so the last candidate gets what is left over.
    const valid = thresholds.filter((threshold) => threshold > 0);
    const roll = (1 - Math.random()) * valid.length;
    const index = thresholds.findIndex((threshold) => threshold >= roll);
    const last = thresholds.lastIndexOf(valid[valid.length - 1]);
    return candidates[Math.max(index === -1 ? last : index, 0)].username;
  }
}
