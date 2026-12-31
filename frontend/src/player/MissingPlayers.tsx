import React, { ReactElement } from "react";
import { GameState, SendWSCommand, WSCommandType } from "../types";
import "./MissingPlayers.css";

type MissingPlayersProps = {
  gameState: GameState;
  isHost: boolean;
  sendWSCommand: SendWSCommand;
};

/**
 * Lists the players who lost their connection. They can always return; until
 * then, the host may let a bot play for them.
 */
export default function MissingPlayers(
  props: MissingPlayersProps
): ReactElement | null {
  const { missing, replaced } = props.gameState;
  if (missing.length + replaced.length === 0) {
    return null;
  }
  return (
    <div id={"missing-players"}>
      {missing.map((name) => (
        <p key={name}>
          {name} is disconnected. They can return at any time.
          {props.isHost && (
            <button
              onClick={() =>
                props.sendWSCommand({
                  command: WSCommandType.REPLACE_WITH_BOT,
                  target: name,
                })
              }
            >
              LET A BOT PLAY
            </button>
          )}
        </p>
      ))}
      {replaced.map((name) => (
        <p key={name}>A bot is playing for {name} until they return.</p>
      ))}
    </div>
  );
}
