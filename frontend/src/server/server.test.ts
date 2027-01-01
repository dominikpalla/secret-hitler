import { LobbyState, PolicyType, Role, WSCommandType } from "../types";
import { SecretHitlerGame } from "./game";
import CpuPlayer from "./cpuPlayer";
import Lobby, { LoginStatus } from "./lobby";

const F = PolicyType.FASCIST;
const L = PolicyType.LIBERAL;

const makeNames = (count: number) =>
  Array.from({ length: count }, (_value, i) => "P" + i);

/** A game where P0 is Hitler, P1 (and more) fascists, and the rest liberals. */
function makeGame(count: number, topCards: PolicyType[] = []) {
  const game = new SecretHitlerGame(makeNames(count));
  const fascists = Math.ceil(count / 2) - 1;
  game.players.forEach((player, i) => {
    player.identity =
      i === 0 ? Role.HITLER : i < fascists ? Role.FASCIST : Role.LIBERAL;
  });
  game.draw = topCards.concat(game.draw).slice(0, 17);
  return game;
}

function vote(game: SecretHitlerGame, yes: boolean) {
  game.players
    .filter((player) => player.alive)
    .forEach((player) => game.registerVote(player.username, yes));
}

function elect(game: SecretHitlerGame, chancellor: string) {
  game.nominateChancellor(chancellor);
  vote(game, true);
}

describe("game", () => {
  test("deals the right roles and cards", () => {
    const expected: Record<number, number> = { 5: 1, 6: 1, 7: 2, 8: 2, 9: 3, 10: 3 };
    for (let count = 5; count <= 10; count++) {
      const game = new SecretHitlerGame(makeNames(count));
      const roles = game.players.map((player) => player.identity);
      expect(roles.filter((r) => r === Role.HITLER)).toHaveLength(1);
      expect(roles.filter((r) => r === Role.FASCIST)).toHaveLength(expected[count]);
      expect(game.draw.filter((p) => p === F)).toHaveLength(11);
      expect(game.draw.filter((p) => p === L)).toHaveLength(6);
    }
    expect(() => new SecretHitlerGame(makeNames(4))).toThrow();
    expect(() => new SecretHitlerGame(makeNames(11))).toThrow();
  });

  test("passes a policy and applies term limits", () => {
    const game = makeGame(7, [F, L, L]);
    elect(game, "P3");
    game.presidentDiscardPolicy(0);
    expect(game.legislativePolicies).toEqual([L, L]);
    game.chancellorEnactPolicy(1);
    expect(game.liberalPolicies).toBe(1);
    expect(game.discard).toHaveLength(2);
    expect(game.state).toBe(LobbyState.POST_LEGISLATIVE);
    game.endPresidentialTerm();
    expect(game.currentPresident).toBe("P1");
    expect(() => game.nominateChancellor("P3")).toThrow();
    expect(() => game.nominateChancellor("P0")).toThrow();
    expect(() => game.nominateChancellor("P1")).toThrow();
    game.nominateChancellor("P2");
  });

  test("lets the last president be chancellor with five players", () => {
    const game = makeGame(5, [F, L, L]);
    elect(game, "P3");
    game.presidentDiscardPolicy(0);
    game.chancellorEnactPolicy(0);
    game.endPresidentialTerm();
    game.nominateChancellor("P0");
  });

  test("a tied vote fails and the third failure enacts the top policy", () => {
    const game = makeGame(6, [F]);
    game.fascistPolicies = 2; // The next one would be a peek if elected.
    for (let i = 0; i < 3; i++) {
      game.nominateChancellor(game.currentPresident === "P5" ? "P0" : "P5");
      game.players.forEach(({ username }, j) => game.registerVote(username, j < 3));
      expect(game.state).toBe(LobbyState.POST_LEGISLATIVE);
      if (i < 2) {
        expect(game.electionTracker).toBe(i + 1);
        game.endPresidentialTerm();
      }
    }
    expect(game.fascistPolicies).toBe(3);
    expect(game.electionTracker).toBe(0);
    expect(game.didElectionTrackerAdvance).toBe(true);
    expect(game.lastChancellor).toBeNull();
  });

  test("activates the powers printed on each board", () => {
    const { PP_INVESTIGATE, PP_ELECTION, PP_EXECUTION, PP_PEEK } = LobbyState;
    const none = LobbyState.POST_LEGISLATIVE;
    const boards: [number, LobbyState[]][] = [
      [6, [none, none, PP_PEEK, PP_EXECUTION, PP_EXECUTION]],
      [8, [none, PP_INVESTIGATE, PP_ELECTION, PP_EXECUTION, PP_EXECUTION]],
      [10, [PP_INVESTIGATE, PP_INVESTIGATE, PP_ELECTION, PP_EXECUTION, PP_EXECUTION]],
    ];
    boards.forEach(([count, powers]) =>
      powers.forEach((power, i) => {
        const game = makeGame(count, [F, F, F]);
        game.fascistPolicies = i;
        elect(game, "P5");
        game.presidentDiscardPolicy(0);
        game.chancellorEnactPolicy(0);
        expect(game.state).toBe(power);
      })
    );
  });

  test("the normal order resumes after a special election", () => {
    const game = makeGame(7);
    game.state = LobbyState.PP_ELECTION;
    expect(() => game.electNextPresident("P0")).toThrow();
    game.electNextPresident("P4");
    game.endPresidentialTerm();
    expect(game.currentPresident).toBe("P4");
    game.state = LobbyState.POST_LEGISLATIVE;
    game.getPlayer("P1").alive = false;
    game.endPresidentialTerm();
    expect(game.currentPresident).toBe("P2");
  });

  test("veto", () => {
    const game = makeGame(5, [F, F, F]);
    elect(game, "P3");
    game.presidentDiscardPolicy(0);
    expect(() => game.chancellorVeto()).toThrow();
    game.fascistPolicies = 5;
    game.chancellorVeto();
    game.presidentialVeto(false);
    expect(() => game.chancellorVeto()).toThrow();
    expect(game.legislativePolicies).toHaveLength(2);

    const other = makeGame(5, [F, F, F]);
    other.fascistPolicies = 5;
    elect(other, "P3");
    other.presidentDiscardPolicy(0);
    other.chancellorVeto();
    other.presidentialVeto(true);
    expect(other.electionTracker).toBe(1);
    expect(other.discard).toHaveLength(3);
    expect(other.didVetoOccurThisTurn).toBe(false);
  });

  test("all four victories", () => {
    const elected = makeGame(5);
    elected.currentPresident = "P2";
    elected.fascistPolicies = 3;
    elect(elected, "P0");
    expect(elected.state).toBe(LobbyState.FASCIST_VICTORY_ELECTION);

    const early = makeGame(5);
    early.currentPresident = "P2";
    early.fascistPolicies = 2;
    elect(early, "P0");
    expect(early.state).toBe(LobbyState.LEGISLATIVE_PRESIDENT);

    const executed = makeGame(5);
    executed.state = LobbyState.PP_EXECUTION;
    executed.currentPresident = "P2";
    executed.executePlayer("P0");
    expect(executed.state).toBe(LobbyState.LIBERAL_VICTORY_EXECUTION);

    [F, L].forEach((policy) => {
      const game = makeGame(5, [policy, policy, policy]);
      game.fascistPolicies = 5;
      game.liberalPolicies = 4;
      elect(game, "P3");
      game.presidentDiscardPolicy(0);
      game.chancellorEnactPolicy(0);
      expect(game.state).toBe(
        policy === F
          ? LobbyState.FASCIST_VICTORY_POLICY
          : LobbyState.LIBERAL_VICTORY_POLICY
      );
    });
  });

  test("dead players cannot vote", () => {
    const game = makeGame(6);
    game.getPlayer("P4").alive = false;
    game.nominateChancellor("P3");
    expect(() => game.registerVote("P4", true)).toThrow();
    vote(game, true);
    expect(game.state).toBe(LobbyState.LEGISLATIVE_PRESIDENT);
  });
});

describe("bots", () => {
  test("play whole games, also after being saved, and never lose a card", () => {
    for (let i = 0; i < 300; i++) {
      let game = new SecretHitlerGame(makeNames(5 + (i % 6)));
      let cpus = game.players.map(({ username }) => new CpuPlayer(username, game));
      let steps = 0;
      while (!game.hasGameFinished()) {
        if (steps % 25 === 0) {
          game = SecretHitlerGame.restore(JSON.parse(JSON.stringify(game)));
          cpus = JSON.parse(JSON.stringify(cpus)).map(CpuPlayer.restore);
        }
        cpus.forEach((cpu) => cpu.update(game));
        expect(cpus.some((cpu) => cpu.act(game))).toBe(true);
        const cards =
          game.draw.length +
          game.discard.length +
          game.legislativePolicies.length +
          game.fascistPolicies +
          game.liberalPolicies;
        expect(cards).toBe(17);
        expect(++steps).toBeLessThan(2000);
      }
    }
  });
});

describe("lobby", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  function join(lobby: Lobby, name: string, key = name, isHost = false, isAway = false) {
    const player = {
      name,
      packets: [] as any[],
      closed: "",
      state: () => player.packets.filter((p) => p.type !== "ok").slice(-1)[0],
      send: (packet: object) => {
        player.packets.push(JSON.parse(JSON.stringify(packet)));
      },
      close: (reason: string) => {
        player.closed = reason;
      },
      command: (command: string, params = {}) =>
        lobby.onCommand(player, { command, ...params }),
      status: LoginStatus.OK,
    };
    player.status = lobby.connect(player, name, key, isHost, isAway);
    return player;
  }

  function startLobby(count: number) {
    let saved: any;
    const lobby = new Lobby((value) => {
      saved = JSON.parse(JSON.stringify(value));
    });
    const players = makeNames(count).map((name, i) => {
      const player = join(lobby, name, name, i === 0);
      player.command(WSCommandType.SELECT_ICON, { icon: "p" + (i + 1) });
      return player;
    });
    return { lobby, players, getSaved: () => saved };
  }

  test("refuses taken names, full lobbies and strangers during a game", () => {
    const { lobby, players } = startLobby(10);
    expect(join(lobby, "P3", "other").status).toBe(LoginStatus.NAME_TAKEN);
    expect(join(lobby, "P11").status).toBe(LoginStatus.FULL);
    players[9].command(WSCommandType.START_GAME);
    expect(players[9].state().type).toBe("lobby");
    players[0].command(WSCommandType.START_GAME);
    expect(players[9].state().type).toBe("game");
    lobby.onConnectionLost(players[9]);
    expect(join(lobby, "P11").status).toBe(LoginStatus.IN_GAME);
    lobby.close();
  });

  test("needs icons, which cannot be shared", () => {
    const { lobby, players } = startLobby(2);
    const newcomer = join(lobby, "New");
    players[0].command(WSCommandType.START_GAME);
    expect(newcomer.state().type).toBe("lobby");
    newcomer.command(WSCommandType.SELECT_ICON, { icon: "p1" });
    expect(newcomer.state().icon.New).toBe("p_default");
    newcomer.command(WSCommandType.SELECT_ICON, { icon: "p15" });
    players[0].command(WSCommandType.START_GAME);
    expect(newcomer.state().playerOrder.sort()).toEqual(
      ["Bot 1", "Bot 2", "New", "P0", "P1"]
    );
    lobby.close();
  });

  test("never sends secrets to those who must not see them", () => {
    const { lobby, players } = startLobby(8);
    players[0].command(WSCommandType.START_GAME);
    players.forEach((player) => {
      const { players: seen } = player.state();
      const known = Object.keys(seen).filter((name) => seen[name].id);
      const role = seen[player.name].id;
      // Hitler knows both fascists. They know each other, but not Hitler.
      expect(known).toHaveLength(role === "HITLER" ? 3 : role === "FASCIST" ? 2 : 1);
    });
    const byName = (name: string) => players.find((p) => p.name === name)!;
    const president = byName(players[0].state().president);
    const chancellor = players.find((p) => p !== president)!;
    chancellor.command(WSCommandType.NOMINATE_CHANCELLOR, { target: president.name });
    expect(chancellor.packets.some((p) => p.type === "refused")).toBe(true);
    president.command(WSCommandType.NOMINATE_CHANCELLOR, { target: chancellor.name });
    players.forEach((p) => p.command(WSCommandType.REGISTER_VOTE, { vote: true }));
    players.forEach((p) =>
      expect(!!p.state().presidentChoices).toBe(p === president)
    );
    president.command(WSCommandType.REGISTER_PRESIDENT_CHOICE, { choice: 0 });
    players.forEach((p) =>
      expect(!!p.state().chancellorChoices).toBe(p === chancellor)
    );
    lobby.close();
  });

  test("fascists know Hitler only in small games, Hitler knows them always", () => {
    for (let count = 5; count <= 10; count++) {
      const { lobby, players } = startLobby(count);
      players[0].command(WSCommandType.START_GAME);
      const seenBy = (role: string) => {
        const player = players.find((p) => p.state().players[p.name].id === role)!;
        const seen = player.state().players;
        return Object.keys(seen)
          .filter((name) => name !== player.name && seen[name].id)
          .map((name) => seen[name].id)
          .sort();
      };
      const fascists = Array(Math.ceil(count / 2) - 2).fill("FASCIST");
      expect(seenBy("LIBERAL")).toEqual([]);
      expect(seenBy("HITLER")).toEqual(fascists);
      expect(seenBy("FASCIST")).toEqual(
        count <= 6 ? ["HITLER"] : fascists.slice(1)
      );
      lobby.close();
    }
  });

  test("bots know no more than players in their seat would", () => {
    const game = makeGame(9);
    const known = (name: string) => new CpuPlayer(name, game).knownPlayerRoles;
    expect(Object.keys(known("P0"))).toHaveLength(9);
    expect(known("P1")).toEqual({ P1: "FASCIST", P2: "FASCIST", P3: "FASCIST" });
    expect(known("P5")).toEqual({ P5: "LIBERAL" });
  });

  test("shows at once who left the page, and lets a bot play for them", () => {
    const { lobby, players } = startLobby(6);
    lobby.setAway(players[3], true);
    expect(players[0].state().missing).toEqual(["P3"]);
    lobby.setAway(players[3], false);
    expect(players[0].state().missing).toEqual([]);
    players[0].command(WSCommandType.START_GAME);

    lobby.setAway(players[2], true);
    expect(players[1].state().missing).toEqual(["P2"]);
    players[0].command(WSCommandType.REPLACE_WITH_BOT, { target: "P2" });
    expect(players[1].state().replaced).toEqual(["P2"]);
    // A new connection of a page in the background does not end that yet.
    lobby.onConnectionLost(players[2]);
    const again = join(lobby, "P2", "P2", false, true);
    expect(players[1].state().replaced).toEqual(["P2"]);
    lobby.setAway(again, false);
    expect(players[1].state().replaced).toEqual([]);
    expect(players[1].state().missing).toEqual([]);

    lobby.setAway(players[0], true);
    expect(players[1].state().missing).toEqual(["P0"]);
    lobby.close();
  });

  test("a player who lost the connection returns to the same game", () => {
    const { lobby, players } = startLobby(6);
    players[0].command(WSCommandType.START_GAME);
    const before = players[2].state().players.P2.id;
    lobby.onConnectionLost(players[2]);
    expect(players[0].state().missing).toEqual(["P2"]);
    jest.advanceTimersByTime(60 * 60 * 1000);
    const returned = join(lobby, "P2");
    expect(returned.state().players.P2.id).toBe(before);
    expect(players[0].state().missing).toEqual([]);

    // The phone fell asleep, but nobody noticed that yet.
    const again = join(lobby, "P2");
    expect(returned.closed).not.toBe("");
    lobby.onConnectionLost(returned);
    expect(players[0].state().missing).toEqual([]);
    expect(again.state().type).toBe("game");
    lobby.close();
  });

  test("only the host lets a bot play for a missing player", () => {
    const { lobby, players } = startLobby(6);
    players[0].command(WSCommandType.START_GAME);
    const replace = (by: number) =>
      players[by].command(WSCommandType.REPLACE_WITH_BOT, { target: "P2" });
    replace(0);
    expect(players[0].state().replaced).toEqual([]);
    lobby.onConnectionLost(players[2]);
    replace(1);
    expect(players[0].state().replaced).toEqual([]);
    replace(0);
    expect(players[0].state().replaced).toEqual(["P2"]);
    expect(players[0].state().missing).toEqual([]);
    join(lobby, "P2");
    expect(players[0].state().replaced).toEqual([]);
    lobby.close();
  });

  test("bots finish the game when everybody leaves, and results wait", () => {
    const { lobby, players } = startLobby(6);
    players[0].command(WSCommandType.START_GAME);
    lobby.onConnectionLost(players[1]);
    players[0].command(WSCommandType.REPLACE_WITH_BOT, { target: "P1" });
    players.slice(2).forEach((player) => lobby.onLeave(player));
    lobby.onLeave(players[0]);
    for (let i = 0; i < 3000; i++) {
      jest.advanceTimersByTime(4000);
    }
    const returned = join(lobby, "P1");
    // Results are only kept while the player may still return.
    expect(returned.state().type).toBe("lobby");
    lobby.close();
  });

  test("a sleeping player still sees the result, then returns to the lobby", () => {
    const { lobby, players } = startLobby(5);
    players[0].command(WSCommandType.START_GAME);
    lobby.onConnectionLost(players[1]);
    const game = (lobby as any).game as SecretHitlerGame;
    game.state = LobbyState.PP_EXECUTION;
    game.currentPresident = "P0";
    const hitler = game.players.find((p) => p.identity === Role.HITLER)!.username;
    if (hitler === "P0") {
      game.currentPresident = "P2";
    }
    players[hitler === "P0" ? 2 : 0].command(WSCommandType.REGISTER_EXECUTION, {
      target: hitler,
    });
    expect(players[0].state().state).toBe("LIBERAL_VICTORY_EXECUTION");
    const returned = join(lobby, "P1");
    expect(returned.packets).toHaveLength(1);
    expect(returned.state().state).toBe("LIBERAL_VICTORY_EXECUTION");
    lobby.onConnectionClosed(returned);
    expect(join(lobby, "P1").state().type).toBe("lobby");
    lobby.close();
  });

  test("continues from a save", () => {
    const { lobby, players, getSaved } = startLobby(5);
    players[0].command(WSCommandType.START_GAME);
    const before = players[0].state();
    const saved = getSaved();
    lobby.close();
    const restored = new Lobby(() => {}, saved);
    const after = join(restored, "P0", "P0", true).state();
    expect(after.players).toEqual(before.players);
    expect(after.president).toBe(before.president);
    expect(after.missing).toEqual(["P1", "P2", "P3", "P4"]);
    restored.close();
  });

  test("forgets players who do not return to a lobby", () => {
    const { lobby, players } = startLobby(3);
    lobby.onConnectionLost(players[1]);
    expect(players[0].state().usernames).toHaveLength(3);
    jest.advanceTimersByTime(121000);
    expect(players[0].state().usernames).toEqual(["P0", "P2"]);
    lobby.onLeave(players[2]);
    expect(players[0].state().usernames).toEqual(["P0"]);
    lobby.close();
  });
});
