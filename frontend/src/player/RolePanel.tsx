import React, { ReactElement, useState } from "react";
import { GameState } from "../types";
import useHideWhenAway from "../util/useHideWhenAway";
import RoleInfo from "./RoleInfo";

type RolePanelProps = { gameState: GameState; user: string };

/**
 * The button in the header that shows the player's role. It stays hidden
 * otherwise, since others may see the screen.
 */
export default function RolePanel(props: RolePanelProps): ReactElement {
  const [isOpen, setIsOpen] = useState(false);
  useHideWhenAway(() => setIsOpen(false));
  return (
    <>
      <button
        id="role-button"
        aria-expanded={isOpen}
        aria-controls="role-panel"
        onClick={() => setIsOpen(!isOpen)}
      >
        {isOpen ? "Skrýt roli" : "Moje role"}
        <svg viewBox="0 0 12 8" aria-hidden="true">
          <path d={isOpen ? "M1 7l5-5 5 5" : "M1 1l5 5 5-5"} />
        </svg>
      </button>
      {isOpen && (
        <div id="role-panel">
          <RoleInfo {...props} />
        </div>
      )}
    </>
  );
}
