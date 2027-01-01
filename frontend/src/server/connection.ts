/**
 * Connects the browsers of the players. The browser that created the lobby (the
 * host) runs the lobby and the game; the others talk to it over WebRTC. The
 * public PeerJS broker only introduces the browsers to each other.
 *
 * Phones cut connections whenever the screen turns off or the browser goes to
 * the background, so both sides notice a dead connection and open a new one.
 */
import Peer, { DataConnection } from "peerjs";
import Lobby, { Connection, LoginStatus } from "./lobby";
import { randomInt } from "./game";
import { LOBBY_CODE_LENGTH } from "../constants";
import { claimHosting, loadHostedLobby, playerKey, saveHostedLobby } from "./storage";

// I, O, U and V can look ambiguous.
const CODE_CHARACTERS = "ABCDEFGHJKLMNPQRSTWXYZ";
/** After this long without a message, a player is considered disconnected. */
const SILENCE_TIMEOUT = 15000;
/** Longest wait for the broker before a new lobby opens without it. */
const BROKER_TIMEOUT = 8000;
const LOGIN_TIMEOUT = 15000;

const MESSAGE_AWAY =
  "Zakladatel teď není ve hře. Jakmile se vrátí, budete pokračovat.";
const MESSAGE_LOST = "Spojení vypadlo. Připojuji se znovu…";
const MESSAGE_NO_BROKER =
  "Ostatní se teď nemůžou připojit ani vrátit. Obnovuji spojení…";

const getPeerId = (code: string) =>
  "secret-hitler-online-p2p-" + code.toLowerCase();

const generateCode = () => {
  let code = "";
  while (code.length < LOBBY_CODE_LENGTH) {
    code += CODE_CHARACTERS[randomInt(CODE_CHARACTERS.length)];
  }
  return code;
};

/** Calls the function whenever the page or the network comes back to life. */
function onWake(callback: () => void): () => void {
  const listener = () => {
    if (document.visibilityState === "visible") {
      callback();
    }
  };
  document.addEventListener("visibilitychange", listener);
  document.addEventListener("resume", listener);
  window.addEventListener("pageshow", listener);
  window.addEventListener("online", listener);
  return () => {
    document.removeEventListener("visibilitychange", listener);
    document.removeEventListener("resume", listener);
    window.removeEventListener("pageshow", listener);
    window.removeEventListener("online", listener);
  };
}

const isPageHidden = () => document.visibilityState === "hidden";

/** Reports whenever the page goes to the background or comes back. */
function onAwayChange(callback: (isAway: boolean) => void): () => void {
  const onChange = () => callback(isPageHidden());
  const onHide = () => callback(true);
  document.addEventListener("visibilitychange", onChange);
  window.addEventListener("pagehide", onHide);
  window.addEventListener("pageshow", onChange);
  return () => {
    document.removeEventListener("visibilitychange", onChange);
    window.removeEventListener("pagehide", onHide);
    window.removeEventListener("pageshow", onChange);
  };
}

/** What the user interface sees of the server, modelled after a WebSocket. */
export abstract class GameSocket {
  /** Called on every (re)connection. The current state follows. */
  onopen: () => void = () => {};
  onmessage: (packet: any) => void = () => {};
  /** Called once the connection ended for good, with the reason. */
  onclose: (reason: string) => void = () => {};
  /** Called with a problem to show to the player, or "" once it is solved. */
  onnotice: (notice: string) => void = () => {};

  protected isClosed = false;

  abstract readonly isHost: boolean;
  abstract send(command: object): void;
  /** Closes the connection, but keeps the player's place for a while. */
  abstract close(): void;
  /** Leaves the lobby. If the host leaves, the lobby is closed. */
  abstract leave(): void;

  protected receive(packet: any) {
    if (this.isClosed) {
      return;
    }
    if (packet.type === "refused") {
      this.onopen(); // Start over from the state that follows.
    } else {
      this.onmessage(packet);
    }
  }

  protected end(reason: string) {
    if (!this.isClosed) {
      this.isClosed = true;
      this.onclose(reason);
    }
  }
}

/////////////////// Host

/** Runs a lobby in this browser and lets the others connect to it. */
class Host {
  private lobby: Lobby;
  private peer?: Peer;
  private retryTimer?: ReturnType<typeof setTimeout>;
  private watchdog: ReturnType<typeof setInterval>;
  private stopOnWake: () => void;
  private attempts = 0;
  private isClosed = false;
  private lastTick = Date.now();
  private guests = new Map<Connection, { lastSeen: number; drop: () => void }>();
  notice = "";
  onNotice: (notice: string) => void = () => {};
  onBroker: (error?: string) => void = () => {};

  /** The token lets the host claim the same peer ID again after a reload. */
  constructor(public code: string, private token: string, saved?: object) {
    this.lobby = new Lobby(
      (lobby) => saveHostedLobby({ code, token, lobby }),
      saved
    );
    this.openPeer();
    this.watchdog = setInterval(() => this.onTick(), 3000);
    this.stopOnWake = onWake(() => {
      if (this.peer && (this.peer.disconnected || this.peer.destroyed)) {
        this.attempts = 0;
        this.openPeer();
      }
    });
  }

  checkLogin(name: string): LoginStatus {
    return this.lobby.checkLogin(name, playerKey);
  }

  connect(connection: Connection, name: string): LoginStatus {
    return this.lobby.connect(
      connection,
      name,
      playerKey,
      true,
      isPageHidden()
    );
  }

  setAway(connection: Connection, isAway: boolean) {
    this.lobby.setAway(connection, isAway);
  }

  onCommand(connection: Connection, command: object) {
    this.lobby.onCommand(connection, command);
  }

  onConnectionClosed(connection: Connection) {
    this.lobby.onConnectionClosed(connection);
  }

  close() {
    this.isClosed = true;
    this.lobby.close();
    clearTimeout(this.retryTimer!);
    clearInterval(this.watchdog);
    this.stopOnWake();
    const peer = this.peer;
    setTimeout(() => peer && peer.destroy(), 1000); // Let the goodbyes through.
  }

  private setNotice(notice: string) {
    this.notice = notice;
    this.onNotice(notice);
  }

  private openPeer() {
    clearTimeout(this.retryTimer!);
    if (this.isClosed) {
      return;
    }
    if (this.peer && !this.peer.destroyed) {
      if (this.peer.disconnected) {
        this.peer.reconnect(); // Keeps the connections to the players.
      }
      return;
    }
    const peer = new Peer(getPeerId(this.code), { token: this.token, debug: 0 });
    this.peer = peer;
    peer.on("open", () => {
      this.attempts = 0;
      clearTimeout(this.retryTimer!);
      this.setNotice("");
      this.onBroker();
    });
    peer.on("connection", (connection: DataConnection) => this.accept(connection));
    peer.on("disconnected", () => this.retry());
    peer.on("error", (error: any) => {
      this.onBroker(error.type);
      if (peer.disconnected || peer.destroyed || !peer.open) {
        this.retry();
      }
    });
  }

  private retry() {
    if (this.isClosed) {
      return;
    }
    this.setNotice(MESSAGE_NO_BROKER);
    clearTimeout(this.retryTimer!);
    const delay = Math.min(10000, 1000 * 2 ** this.attempts++);
    this.retryTimer = setTimeout(() => this.openPeer(), delay);
  }

  private accept(channel: DataConnection) {
    const send = (message: object) => {
      if (channel.open) {
        channel.send(JSON.stringify(message));
      }
    };
    const guest: Connection = {
      send,
      close: (reason) => {
        send({ type: "closed", reason });
        this.guests.delete(guest);
        setTimeout(() => channel.close(), 500);
      },
    };
    const status = {
      lastSeen: Date.now(),
      drop: () => {
        this.guests.delete(guest);
        this.lobby.onConnectionLost(guest);
        channel.close();
      },
    };
    channel.on("open", () => this.guests.set(guest, status));
    channel.on("close", () => this.guests.has(guest) && status.drop());
    channel.on("error", () => {});
    channel.on("data", (data: any) => {
      status.lastSeen = Date.now();
      let message: any;
      try {
        message = JSON.parse(data);
      } catch {
        return;
      }
      switch (message && message.type) {
        case "ping":
          return send({ type: "pong" });
        case "check":
          return send({
            type: "status",
            status: this.lobby.checkLogin(message.name, message.key),
          });
        case "join":
          // The state is sent during connect(), so the greeting goes first.
          const result = this.lobby.checkLogin(message.name, message.key);
          send({ type: "status", status: result, joined: true });
          if (result === LoginStatus.OK) {
            this.lobby.connect(
              guest,
              message.name,
              message.key,
              false,
              message.away === true
            );
          }
          return;
        case "command":
          return this.lobby.onCommand(guest, message.command || {});
        case "away":
          return this.lobby.setAway(guest, message.away === true);
        case "bye":
          return this.lobby.onConnectionClosed(guest);
        case "leave":
          return this.lobby.onLeave(guest);
        default:
      }
    });
  }

  /** Drops the players who went silent, unless this device was asleep itself. */
  private onTick() {
    const now = Date.now();
    const wasAsleep = now - this.lastTick > 9000;
    this.lastTick = now;
    this.guests.forEach((status) => {
      if (wasAsleep) {
        status.lastSeen = now;
      } else if (now - status.lastSeen > SILENCE_TIMEOUT) {
        status.drop();
      }
    });
    if (wasAsleep && this.peer && !this.peer.destroyed && !this.peer.disconnected) {
      // The broker may have forgotten us without this browser noticing.
      this.peer.disconnect();
      this.attempts = 0;
      this.openPeer();
    }
  }
}

/** The host's own connection to the lobby in this browser. */
class LocalSocket extends GameSocket {
  readonly isHost = true;
  private connection: Connection;
  private stopAwayReports: () => void;

  constructor(private host: Host, name: string) {
    super();
    // The others have to hear about it before the browser suspends this page.
    this.stopAwayReports = onAwayChange((isAway) =>
      host.setAway(this.connection, isAway)
    );
    this.connection = {
      // Everything goes through JSON, so the interface never shares any
      // objects with the running game.
      send: (packet) => {
        const data = JSON.stringify(packet);
        setTimeout(() => this.receive(JSON.parse(data)), 0);
      },
      close: (reason) => setTimeout(() => this.end(reason), 0),
    };
    setTimeout(() => {
      if (this.isClosed) {
        return;
      }
      host.onNotice = (notice) => this.onnotice(notice);
      this.onnotice(host.notice);
      this.onopen();
      const status = host.connect(this.connection, name);
      if (status !== LoginStatus.OK) {
        this.end(getLoginError(status, name));
      }
    }, 0);
  }

  send(command: object) {
    const data = JSON.stringify(command);
    setTimeout(() => this.host.onCommand(this.connection, JSON.parse(data)), 0);
  }

  close() {
    this.isClosed = true;
    this.stopAwayReports();
    this.host.onConnectionClosed(this.connection);
  }

  leave() {
    this.isClosed = true;
    this.stopAwayReports();
    this.host.close();
    hosted = null;
    saveHostedLobby(null);
  }
}

/////////////////// Guest

/** A connection to a lobby in the browser of another player. */
class RemoteSocket extends GameSocket {
  readonly isHost = false;
  private peer?: Peer;
  private channel?: DataConnection;
  private retryTimer?: ReturnType<typeof setTimeout>;
  private attemptTimer?: ReturnType<typeof setTimeout>;
  private heartbeat: ReturnType<typeof setInterval>;
  private stopOnWake: () => void;
  private stopAwayReports: () => void;
  private attempts = 0;
  private lastSeen = Date.now();
  private lastTick = Date.now();
  private isJoining = false;
  /** Called with the result of the login check. */
  oncheck: (status: LoginStatus) => void = () => {};

  constructor(public code: string, public name: string) {
    super();
    this.heartbeat = setInterval(() => this.onTick(), 2500);
    this.stopOnWake = onWake(() => this.onWake());
    this.stopAwayReports = onAwayChange((isAway) =>
      this.sendRaw({ type: "away", away: isAway })
    );
    this.openPeer();
  }

  /** Joins the lobby, now and after every reconnection. */
  join() {
    this.isJoining = true;
    this.sayHello();
  }

  send(command: object) {
    // Without a connection, the command is dropped. The player is asked again
    // when the state arrives after reconnecting.
    this.sendRaw({ type: "command", command });
  }

  close() {
    this.sendRaw({ type: "bye" });
    this.dispose();
  }

  leave() {
    this.sendRaw({ type: "leave" });
    this.dispose();
  }

  private dispose() {
    this.isClosed = true;
    clearInterval(this.heartbeat);
    clearTimeout(this.retryTimer!);
    clearTimeout(this.attemptTimer!);
    this.stopOnWake();
    this.stopAwayReports();
    const peer = this.peer;
    setTimeout(() => peer && peer.destroy(), 500); // Let the goodbye through.
  }

  protected end(reason: string) {
    if (!this.isClosed) {
      this.dispose();
      this.onclose(reason);
    }
  }

  private sendRaw(message: object) {
    if (this.channel && this.channel.open) {
      this.channel.send(JSON.stringify(message));
    }
  }

  private sayHello() {
    this.sendRaw({
      type: this.isJoining ? "join" : "check",
      name: this.name,
      key: playerKey,
      away: isPageHidden(),
    });
  }

  private openPeer() {
    clearTimeout(this.retryTimer!);
    clearTimeout(this.attemptTimer!);
    if (this.isClosed) {
      return;
    }
    const previous = this.peer;
    this.channel = undefined;
    const peer = new Peer({ debug: 0 });
    this.peer = peer;
    if (previous) {
      previous.destroy();
    }
    const isCurrent = () => this.peer === peer && !this.isClosed;
    this.attemptTimer = setTimeout(() => {
      if (isCurrent()) {
        this.retry(MESSAGE_AWAY);
      }
    }, this.attempts === 0 ? 4000 : 8000); // Slow networks get more time.

    peer.on("open", () => {
      if (!isCurrent() || this.channel) {
        return;
      }
      const channel = peer.connect(getPeerId(this.code), { reliable: true });
      this.channel = channel;
      channel.on("open", () => {
        if (isCurrent()) {
          this.lastSeen = Date.now();
          this.sayHello();
        }
      });
      channel.on("data", (data: any) => {
        if (isCurrent()) {
          this.lastSeen = Date.now();
          this.onData(JSON.parse(data));
        }
      });
      channel.on("close", () => {
        if (isCurrent()) {
          this.retry(MESSAGE_LOST);
        }
      });
      channel.on("error", () => {});
    });
    peer.on("error", (error: any) => {
      if (!isCurrent()) {
        return;
      }
      if (error.type === "peer-unavailable") {
        this.oncheck(LoginStatus.NOT_FOUND);
        this.retry(MESSAGE_AWAY);
      } else if (!this.channel || !this.channel.open) {
        this.retry(MESSAGE_LOST);
      }
    });
  }

  private onData(message: any) {
    switch (message.type) {
      case "pong":
        return;
      case "closed":
        return this.end(message.reason);
      case "status":
        clearTimeout(this.attemptTimer!);
        this.attempts = 0;
        if (!message.joined) {
          return this.oncheck(message.status);
        }
        if (message.status !== LoginStatus.OK) {
          return this.end(getLoginError(message.status, this.name));
        }
        this.onnotice("");
        return this.onopen();
      default:
        this.receive(message);
    }
  }

  private retry(notice: string) {
    clearTimeout(this.retryTimer!);
    clearTimeout(this.attemptTimer!);
    this.channel = undefined;
    this.onnotice(notice);
    const delay = Math.min(3000, 500 * 2 ** this.attempts++);
    this.retryTimer = setTimeout(() => this.openPeer(), delay);
  }

  private onTick() {
    const now = Date.now();
    const wasAsleep = now - this.lastTick > 8000;
    this.lastTick = now;
    if (wasAsleep) {
      this.onWake();
      return;
    }
    if (this.channel && this.channel.open) {
      if (now - this.lastSeen > 10000) {
        this.retry(MESSAGE_AWAY);
      } else {
        this.sendRaw({ type: "ping" });
      }
    }
  }

  private onWake() {
    if (!this.channel || !this.channel.open) {
      this.attempts = 0;
      this.openPeer();
      return;
    }
    const channel = this.channel;
    const asked = Date.now();
    this.sendRaw({ type: "ping" });
    setTimeout(() => {
      if (this.channel === channel && this.lastSeen < asked && !this.isClosed) {
        this.attempts = 0;
        this.openPeer();
      }
    }, 2000);
  }
}

/////////////////// Interface for the app

let hosted: Host | null = null;
/** The connection that verified a login, to be used for joining. */
let checked: RemoteSocket | null = null;

export function getLoginError(status: LoginStatus, name: string): string {
  switch (status) {
    case LoginStatus.NOT_FOUND:
      return "Lobby s tímhle kódem neběží.";
    case LoginStatus.NAME_TAKEN:
      return `Jméno ${name} už v lobby někdo má.`;
    case LoginStatus.IN_GAME:
      return "V lobby se právě hraje. Počkej na konec hry.";
    case LoginStatus.FULL:
      return "Lobby je plné.";
    default:
      return "Připojení se nepovedlo. Zkus to znovu.";
  }
}

/**
 * Creates a lobby in this browser and returns its code. Without an internet
 * connection, the lobby still opens for a game with bots.
 */
export async function createLobby(): Promise<string> {
  if (!(await claimHosting())) {
    throw new Error("Lobby už máš otevřené v jiném okně.");
  }
  if (hosted) {
    hosted.close();
  }
  for (;;) {
    const host = new Host(generateCode(), playerKey + "-" + Date.now());
    const error = await new Promise<string | undefined>((resolve) => {
      host.onBroker = resolve;
      setTimeout(resolve, BROKER_TIMEOUT);
    });
    host.onBroker = () => {};
    if (error !== "unavailable-id") {
      hosted = host;
      return host.code;
    }
    host.close(); // Somebody else has a lobby with this code.
  }
}

/** Opens the lobby that this browser hosted before the page was reloaded. */
export async function restoreHostedLobby(code: string): Promise<boolean> {
  const saved = loadHostedLobby();
  if (hosted || !saved || saved.code !== code || !(await claimHosting())) {
    return false;
  }
  hosted = new Host(saved.code, saved.token, saved.lobby);
  return true;
}

export function checkLogin(name: string, code: string): Promise<LoginStatus> {
  if (hosted && hosted.code === code) {
    return Promise.resolve(hosted.checkLogin(name));
  }
  if (checked) {
    checked.close();
  }
  const socket = new RemoteSocket(code, name);
  checked = socket;
  return new Promise((resolve, reject) => {
    const giveUp = () => {
      socket.close();
      reject(new Error("Timed out."));
    };
    const timer = setTimeout(giveUp, LOGIN_TIMEOUT);
    socket.oncheck = (status) => {
      clearTimeout(timer);
      socket.oncheck = () => {};
      if (status !== LoginStatus.OK) {
        socket.close();
        checked = null;
      }
      resolve(status);
    };
  });
}

/** Connects a player to a lobby and keeps reconnecting until they leave. */
export function openSocket(name: string, code: string): GameSocket {
  if (hosted && hosted.code === code) {
    return new LocalSocket(hosted, name);
  }
  let socket = checked;
  checked = null;
  if (!socket || socket.code !== code || socket.name !== name) {
    socket = new RemoteSocket(code, name);
  }
  socket.join();
  return socket;
}
