import React, { ReactElement, useEffect, useState } from "react";

/** The browser's offer to install the app. It may come before the first render. */
let installPrompt: any = null;
let onPromptChange = () => {};

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
  onPromptChange();
});
window.addEventListener("appinstalled", () => {
  installPrompt = null;
  onPromptChange();
});

const isInstalled = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as any).standalone === true;

/** iPhones and iPads can only install an app through their share menu. */
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);

/** Offers to install the game as an app, where the browser supports it. */
export default function InstallApp(): ReactElement | null {
  const [, setPrompt] = useState(installPrompt);
  useEffect(() => {
    onPromptChange = () => setPrompt(installPrompt);
    onPromptChange();
    return () => {
      onPromptChange = () => {};
    };
  }, []);

  if (isInstalled()) {
    return null;
  }
  if (installPrompt) {
    return (
      <button onClick={() => installPrompt.prompt()}>Nainstalovat jako aplikaci</button>
    );
  }
  if (isIOS) {
    return (
      <p className="muted">
        Na plochu hru přidáš v Safari přes Sdílet a Přidat na plochu.
      </p>
    );
  }
  return null;
}
