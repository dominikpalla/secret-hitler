/**
 * What survives a reload of the page: who the player is, which lobby they are
 * in and, for the host, the lobby itself. Phones often discard pages that are in
 * the background, so this is what a game continues from.
 */
const KEY_PLAYER = "secret-hitler-player";
const KEY_SESSION = "secret-hitler-session";
const KEY_HOSTED = "secret-hitler-hosted-v1";
const MAX_AGE = 12 * 60 * 60 * 1000;

function read(storage: Storage, key: string): any {
  try {
    const value = JSON.parse(storage.getItem(key) || "null");
    return value && Date.now() - value.savedAt < MAX_AGE ? value : null;
  } catch {
    return null;
  }
}

function write(storage: Storage, key: string, value: object | null) {
  try {
    if (value) {
      storage.setItem(key, JSON.stringify({ ...value, savedAt: Date.now() }));
    } else {
      storage.removeItem(key);
    }
  } catch {
    // The storage is full or disabled. The game goes on, it just won't
    // survive a reload.
  }
}

function createKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** A secret by which a lobby recognizes a returning player. */
export const playerKey: string = (() => {
  try {
    const key = localStorage.getItem(KEY_PLAYER) || createKey();
    localStorage.setItem(KEY_PLAYER, key);
    return key;
  } catch {
    return createKey();
  }
})();

export type Session = { name: string; lobby: string; isHost: boolean };

/** Each window prefers its own session, so that two of them can play. */
export const loadSession = (): Session | null =>
  read(sessionStorage, KEY_SESSION) || read(localStorage, KEY_SESSION);

export function saveSession(session: Session | null) {
  write(sessionStorage, KEY_SESSION, session);
  write(localStorage, KEY_SESSION, session);
}

type HostedLobby = { code: string; token: string; lobby: object };

export const loadHostedLobby = (): HostedLobby | null =>
  read(localStorage, KEY_HOSTED);

export const saveHostedLobby = (hosted: HostedLobby | null) =>
  write(localStorage, KEY_HOSTED, hosted);

let isHostingClaimed = false;

/** Makes sure that only one window runs a lobby. */
export function claimHosting(): Promise<boolean> {
  const locks = (navigator as any).locks;
  if (isHostingClaimed || !locks) {
    return Promise.resolve(true);
  }
  return new Promise((resolve) => {
    locks
      .request("secret-hitler-host", { ifAvailable: true }, (lock: any) => {
        isHostingClaimed = !!lock;
        resolve(!!lock);
        // Hold the lock until the window is closed.
        return lock ? new Promise(() => {}) : undefined;
      })
      .catch(() => resolve(true));
  });
}
