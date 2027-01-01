import React, { ReactElement } from "react";
import { GameState, SendWSCommand, WSCommandType } from "../types";

type MissingPlayersProps = {
  gameState: GameState;
  isHost: boolean;
  sendWSCommand: SendWSCommand;
};

/**
 * Lists the players who left the page or lost their connection. They can always
 * return; until then, the host may let a bot play for them.
 */
export default function MissingPlayers(
  props: MissingPlayersProps
): ReactElement | null {
  const { missing, replaced, players } = props.gameState;
  const isAlive = (name: string) => players[name] && players[name].alive;
  const waiting = missing.filter(isAlive);
  const standIns = replaced.filter(isAlive);
  if (waiting.length + standIns.length === 0) {
    return null;
  }
  return (
    <section id="missing-players">
      {waiting.map((name) => (
        <div key={name}>
          <p>
            <b>{name}</b> teď není ve hře. Vrátit se může kdykoli.
          </p>
          {props.isHost && (
            <button
              onClick={() =>
                props.sendWSCommand({
                  command: WSCommandType.REPLACE_WITH_BOT,
                  target: name,
                })
              }
            >
              Nechat hrát bota
            </button>
          )}
        </div>
      ))}
      {standIns.map((name) => (
        <div key={name}>
          <p>
            <b>{name}</b>: do návratu hraje bot.
          </p>
        </div>
      ))}
    </section>
  );
}
