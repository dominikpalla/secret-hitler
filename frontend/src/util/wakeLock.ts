/** Keeps the screen of a phone from turning off by itself during a game. */
let isWanted = false;
let lock: any = null;

async function update() {
  const wakeLock = (navigator as any).wakeLock;
  if (!wakeLock || document.visibilityState !== "visible") {
    return; // The browser releases the lock by itself when hidden.
  }
  try {
    if (isWanted && (!lock || lock.released)) {
      lock = await wakeLock.request("screen");
    }
    if (!isWanted && lock) {
      await lock.release();
      lock = null;
    }
  } catch {
    // Refused, for example because of a low battery.
  }
}

document.addEventListener("visibilitychange", update);

export function keepScreenOn(shouldKeepOn: boolean) {
  isWanted = shouldKeepOn;
  update();
}
