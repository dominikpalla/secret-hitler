/**
 * A lobby: its members, their icons and the game they play. Ported from
 * `Lobby`, `GameToJSONConverter` and the message handling of
 * `SecretHitlerServer` in the Java backend.
 *
 * It knows nothing about the network. Each member is reached through a
 * `Connection`, and may drop out and come back at any time.
 */
import { GameState, LobbyState, WSCommandType } from "../types";
import {
  MAX_PLAYERS,
  knowsIdentity,
  MIN_PLAYERS,
  RuleError,
  SecretHitlerGame,
  shuffle,
} from "./game";
import CpuPlayer from "./cpuPlayer";
import { defaultPortrait, portraitNames } from "../art/face";

export type Connection = {
  send: (packet: object) => void;
  /** Ends the connection for good; the player should not reconnect. */
  close: (reason: string) => void;
};

/** The same status codes as the `/check-login` request of the Java backend. */
export enum LoginStatus {
  OK = 200,
  BAD_REQUEST = 400,
  NAME_TAKEN = 403,
  NOT_FOUND = 404,
  IN_GAME = 488,
  FULL = 489,
}

type Member = {
  name: string;
  /** A secret of the player's browser. Proves that a login is a return. */
  key: string;
  isHost: boolean;
  connection: Connection | null;
  /** The player's page is in the background, so they do not see the game. */
  isAway: boolean;
  removal?: ReturnType<typeof setTimeout>;
};

const isPresent = (member: Member) => !!member.connection && !member.isAway;

const MAX_NAME_LENGTH = 12;
/** How long a lobby waits for a player who closed the game. */
const LEFT_TIMEOUT = 3000;
/** How long a lobby waits for a player whose connection was lost. */
const LOST_TIMEOUT = 120000;
const CPU_ACTION_DELAY = 4000;

export default class Lobby {
  private members: Member[] = [];
  private icons: Record<string, string> = {};
  private game: SecretHitlerGame | null = null;
  private cpuPlayers: CpuPlayer[] = [];
  /** The final state of the last game, for those who have not seen it yet. */
  private results: Record<string, object> = {};
  private cpuTimer?: ReturnType<typeof setTimeout>;
  private isClosed = false;

  constructor(
    private onSave: (saved: object) => void,
    saved?: any,
    private cpuDelay = CPU_ACTION_DELAY
  ) {
    if (saved) {
      this.icons = saved.icons;
      this.results = saved.results;
      this.game = saved.game && SecretHitlerGame.restore(saved.game);
      this.cpuPlayers = saved.cpuPlayers.map(CpuPlayer.restore);
      this.members = saved.members.map((m: any) => ({
        ...m,
        connection: null,
        isAway: false,
      }));
      this.members.forEach((member) => this.scheduleRemoval(member, LOST_TIMEOUT));
      this.update();
    }
  }

  private save() {
    this.onSave({
      icons: this.icons,
      results: this.results,
      game: this.game,
      cpuPlayers: this.cpuPlayers,
      members: this.members.map(({ name, key, isHost }) => ({
        name,
        key,
        isHost,
      })),
    });
  }

  /////////////////// Members

  /** The first player in the lobby is counted as the VIP. */
  private getUsernames(): string[] {
    const isHost = (member: Member) => (member.isHost ? 0 : 1);
    return [...this.members]
      .sort((a, b) => isHost(a) - isHost(b))
      .map((member) => member.name);
  }

  private getMember(name: string): Member | undefined {
    return this.members.find((member) => member.name === name);
  }

  checkLogin(name: any, key: any): LoginStatus {
    if (
      typeof name !== "string" ||
      typeof key !== "string" ||
      !name.trim() ||
      name.length > MAX_NAME_LENGTH ||
      name === "__proto__"
    ) {
      return LoginStatus.BAD_REQUEST;
    }
    const member = this.getMember(name);
    if (member) {
      // A returning player may still look connected, for example after their
      // phone fell asleep. Somebody else must not take a connected seat.
      return member.connection && member.key !== key
        ? LoginStatus.NAME_TAKEN
        : LoginStatus.OK;
    }
    if (this.game) {
      return LoginStatus.IN_GAME;
    }
    return this.members.length >= MAX_PLAYERS
      ? LoginStatus.FULL
      : LoginStatus.OK;
  }

  connect(
    connection: Connection,
    name: string,
    key: string,
    isHost = false,
    isAway = false
  ): LoginStatus {
    const status = this.checkLogin(name, key);
    if (status !== LoginStatus.OK) {
      return status;
    }
    let member = this.getMember(name);
    if (!member) {
      member = { name, key, isHost, connection: null, isAway };
      this.members.push(member);
      const isIconTaken = this.members.some(
        (other) => other !== member && this.icons[other.name] === this.icons[name]
      );
      if (!this.icons[name] || isIconTaken) {
        this.icons[name] = defaultPortrait;
      }
    }
    if (member.connection) {
      member.connection.close("Lobby máš otevřené v jiném okně.");
    }
    clearTimeout(member.removal!);
    member.connection = connection;
    member.key = key;
    member.isAway = isAway;
    if (!isAway) {
      this.removeStandIn(name);
    }
    if (this.results[name]) {
      connection.send(this.results[name]);
    }
    this.update();
    return status;
  }

  private getMemberOf(connection: Connection): Member | undefined {
    return this.members.find((member) => member.connection === connection);
  }

  /** The player's page went to the background, or came back from it. */
  setAway(connection: Connection, isAway: boolean) {
    const member = this.getMemberOf(connection);
    if (!member || member.isAway === isAway) {
      return;
    }
    member.isAway = isAway;
    if (!isAway) {
      this.removeStandIn(member.name);
    }
    this.update();
  }

  /** The connection was lost. The player is expected to come back. */
  onConnectionLost(connection: Connection) {
    this.disconnect(connection, LOST_TIMEOUT);
  }

  /** The player closed the connection, which they do at the end of a game. */
  onConnectionClosed(connection: Connection) {
    const member = this.getMemberOf(connection);
    if (member) {
      delete this.results[member.name];
      this.disconnect(connection, LEFT_TIMEOUT);
    }
  }

  /** The player left the lobby. In a game, a bot takes their seat. */
  onLeave(connection: Connection) {
    const member = this.getMemberOf(connection);
    if (!member) {
      return;
    }
    member.connection = null;
    if (this.game) {
      this.addStandIn(member.name);
    } else {
      this.removeMember(member);
    }
    this.update();
  }

  private disconnect(connection: Connection, timeout: number) {
    const member = this.getMemberOf(connection);
    if (!member) {
      return;
    }
    member.connection = null;
    this.scheduleRemoval(member, timeout);
    this.update();
  }

  private scheduleRemoval(member: Member, timeout: number) {
    clearTimeout(member.removal!);
    member.removal = setTimeout(() => {
      // Seats in a running game are always kept for their players.
      if (!this.isClosed && !member.connection && !this.game) {
        this.removeMember(member);
        this.update();
      }
    }, timeout);
  }

  private removeMember(member: Member) {
    clearTimeout(member.removal!);
    delete this.results[member.name];
    this.members = this.members.filter((other) => other !== member);
  }

  close() {
    this.isClosed = true;
    clearTimeout(this.cpuTimer!);
    this.members.forEach((member) => {
      clearTimeout(member.removal!);
      if (member.connection) {
        member.connection.close("Zakladatel lobby zavřel.");
      }
    });
  }

  /////////////////// Bots

  /** Lets a bot play for a player who is gone, until they return. */
  private addStandIn(name: string) {
    if (this.game && !this.cpuPlayers.some((cpu) => cpu.name === name)) {
      this.cpuPlayers.push(new CpuPlayer(name, this.game));
    }
  }

  private removeStandIn(name: string) {
    if (this.game && this.game.hasPlayer(name)) {
      this.game.getPlayer(name).isCpu = false;
      this.cpuPlayers = this.cpuPlayers.filter((cpu) => cpu.name !== name);
    }
  }

  /** Lets the bots act. The next move only comes after a delay. */
  private runCpuPlayers() {
    const game = this.game;
    if (this.cpuTimer !== undefined || !game) {
      return;
    }
    this.cpuPlayers.forEach((cpu) => cpu.update(game));
    const state = game.state;
    const didAct =
      state === LobbyState.CHANCELLOR_VOTING
        ? // Votes only matter to the others once everybody has voted.
          this.cpuPlayers.some((cpu) => cpu.act(game) && game.state !== state)
        : this.cpuPlayers.some((cpu) => cpu.act(game));
    if (didAct) {
      this.cpuTimer = setTimeout(() => {
        this.cpuTimer = undefined;
        this.update();
      }, this.cpuDelay);
    }
  }

  /////////////////// Game

  private startGame(name: string) {
    const usernames = this.getUsernames();
    if (this.game) {
      throw new RuleError("Cannot start a new game while a game is in progress.");
    }
    if (usernames[0] !== name) {
      throw new RuleError("Only the VIP can start the game.");
    }
    if (usernames.some((user) => this.icons[user] === defaultPortrait)) {
      throw new RuleError("Not all players have selected icons.");
    }
    const cpuNames: string[] = [];
    for (let i = 1; usernames.length + cpuNames.length < MIN_PLAYERS; i++) {
      if (!usernames.includes("Bot " + i)) {
        cpuNames.push("Bot " + i);
      }
    }
    const game = new SecretHitlerGame(shuffle(usernames.concat(cpuNames)));
    this.game = game;
    this.results = {};
    const taken = usernames.map((user) => this.icons[user]);
    const free = shuffle(
      portraitNames.filter((portrait) => !taken.includes(portrait))
    );
    cpuNames.forEach((cpuName, i) => (this.icons[cpuName] = free[i]));
    this.cpuPlayers = cpuNames.map((cpuName) => new CpuPlayer(cpuName, game));
    clearTimeout(this.cpuTimer!);
    this.cpuTimer = undefined;
  }

  private selectIcon(name: string, icon: any) {
    if (!portraitNames.includes(icon)) {
      throw new RuleError("There is no such icon.");
    }
    if (!this.members.some((member) => this.icons[member.name] === icon)) {
      this.icons[name] = icon;
    }
  }

  private getGamePacket(game: SecretHitlerGame, name: string): object {
    const me = game.getPlayer(name);
    const isPresident = game.currentPresident === name;
    const isChancellor = game.currentChancellor === name;

    const players: GameState["players"] = {};
    game.players.forEach((player) => {
      players[player.username] = {
        alive: player.alive,
        investigated: player.investigated,
        id:
          game.hasGameFinished() ||
          knowsIdentity(me, player, game.players.length)
            ? player.identity
            : undefined,
      };
    });
    const seats = this.members.filter((member) => !isPresent(member));
    const hasStandIn = (member: Member) =>
      this.cpuPlayers.some((cpu) => cpu.name === member.name);

    return {
      type: "game",
      players,
      playerOrder: game.players.map((player) => player.username),
      president: game.currentPresident,
      chancellor: game.currentChancellor || undefined,
      state: game.state,
      lastState: game.lastState,
      lastPresident: game.lastPresident || undefined,
      lastChancellor: game.lastChancellor || undefined,
      targetUser: game.target || undefined,
      electionTracker: game.electionTracker,
      electionTrackerAdvanced: game.didElectionTrackerAdvance,
      lastPolicy: game.lastEnactedPolicy,
      drawSize: game.draw.length,
      discardSize: game.discard.length,
      fascistPolicies: game.fascistPolicies,
      liberalPolicies: game.liberalPolicies,
      userVotes: game.votes,
      vetoOccurred: game.didVetoOccurThisTurn,
      // Secrets are only sent to the player who may see them.
      presidentChoices:
        game.state === LobbyState.LEGISLATIVE_PRESIDENT && isPresident
          ? game.legislativePolicies
          : undefined,
      chancellorChoices:
        game.state === LobbyState.LEGISLATIVE_CHANCELLOR && isChancellor
          ? game.legislativePolicies
          : undefined,
      peek:
        game.state === LobbyState.PP_PEEK && isPresident
          ? game.getPeek()
          : undefined,
      investigation: (isPresident && game.investigation) || undefined,
      icon: this.icons,
      missing: game.hasGameFinished()
        ? []
        : seats.filter((m) => !hasStandIn(m)).map((m) => m.name),
      replaced: seats.filter(hasStandIn).map((m) => m.name),
      bots: game.players
        .map((player) => player.username)
        .filter((username) => !this.getMember(username)),
    };
  }

  /** Sends the current state to everybody and lets the bots continue. */
  private update() {
    if (this.isClosed) {
      return;
    }
    const game = this.game;
    this.members.forEach((member) => {
      const packet = game
        ? this.getGamePacket(game, member.name)
        : {
            type: "lobby",
            usernames: this.getUsernames(),
            icon: this.icons,
            missing: this.members.filter((m) => !isPresent(m)).map((m) => m.name),
          };
      if (game && game.hasGameFinished()) {
        this.results[member.name] = packet;
      }
      // While the result waits to be seen, there is no lobby to return to yet.
      if (member.connection && (game || !this.results[member.name])) {
        member.connection.send(packet);
      }
    });
    if (game && game.hasGameFinished()) {
      this.game = null;
      this.cpuPlayers = [];
      this.members
        .filter((member) => !member.connection)
        .forEach((member) => this.scheduleRemoval(member, LOST_TIMEOUT));
    }
    this.runCpuPlayers();
    this.save();
  }

  /** Handles a command. Refused commands make the client start over. */
  onCommand(connection: Connection, message: any) {
    const member = this.getMemberOf(connection);
    if (!member || this.isClosed) {
      return;
    }
    try {
      this.runCommand(member, message);
      connection.send({ type: "ok" });
    } catch (error) {
      if (!(error instanceof RuleError)) {
        console.error(error);
      }
      connection.send({ type: "refused" });
    }
    this.update();
  }

  private runCommand({ name, isHost }: Member, message: any) {
    switch (message.command) {
      case WSCommandType.START_GAME:
        return this.startGame(name);
      case WSCommandType.SELECT_ICON:
        return this.selectIcon(name, message.icon);
      case WSCommandType.GET_STATE:
        return;
      default:
    }

    const game = this.game;
    if (!game) {
      throw new RuleError("There is no game in progress.");
    }
    const verifyIsPresident = () => {
      if (game.currentPresident !== name) {
        throw new RuleError(`The player '${name}' is not currently president.`);
      }
    };
    const verifyIsChancellor = () => {
      if (game.currentChancellor !== name) {
        throw new RuleError(`The player '${name}' is not currently chancellor.`);
      }
    };
    switch (message.command) {
      case WSCommandType.REPLACE_WITH_BOT:
        const target = this.getMember(message.target);
        if (!isHost || !target || isPresent(target)) {
          throw new RuleError("Only missing players can be replaced by the host.");
        }
        return this.addStandIn(target.name);
      case WSCommandType.REGISTER_VOTE:
        return game.registerVote(name, message.vote === true);
      case WSCommandType.REGISTER_CHANCELLOR_CHOICE:
        verifyIsChancellor();
        return game.chancellorEnactPolicy(message.choice);
      case WSCommandType.REGISTER_CHANCELLOR_VETO:
        verifyIsChancellor();
        return game.chancellorVeto();
      default:
    }

    verifyIsPresident();
    switch (message.command) {
      case WSCommandType.NOMINATE_CHANCELLOR:
        return game.nominateChancellor(message.target);
      case WSCommandType.REGISTER_PRESIDENT_CHOICE:
        return game.presidentDiscardPolicy(message.choice);
      case WSCommandType.REGISTER_PRESIDENT_VETO:
        return game.presidentialVeto(message.veto === true);
      case WSCommandType.REGISTER_EXECUTION:
        return game.executePlayer(message.target);
      case WSCommandType.REGISTER_SPECIAL_ELECTION:
        return game.electNextPresident(message.target);
      case WSCommandType.GET_INVESTIGATION:
        return void game.investigatePlayer(message.target);
      case WSCommandType.REGISTER_PEEK:
        return game.endPeek();
      case WSCommandType.END_TERM:
        return game.endPresidentialTerm();
      default:
        throw new RuleError(`Unrecognized command ${message.command}.`);
    }
  }
}
