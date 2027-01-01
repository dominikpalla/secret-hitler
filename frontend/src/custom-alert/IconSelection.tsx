import React, { ReactElement } from "react";
import Face, {
  defaultPortrait,
  getPortraitLabel,
  portraitNames,
} from "../art/face";
import { SendWSCommand, WSCommandType } from "../types";
import ButtonPrompt from "./ButtonPrompt";

type IconSelectionProps = {
  playerToIcon: Record<string, string>;
  players: string[];
  sendWSCommand: SendWSCommand;
  user: string;
  onConfirm: () => void;
};

/** Lets the player choose a portrait that nobody else has. */
export default function IconSelection(props: IconSelectionProps): ReactElement {
  const mine = props.playerToIcon[props.user];
  const taken = props.players.map((player) => props.playerToIcon[player]);
  return (
    <ButtonPrompt
      label="Vyber si podobu"
      buttonText="Hotovo"
      buttonDisabled={!mine || mine === defaultPortrait}
      buttonOnClick={props.onConfirm}
    >
      <div id="icon-container">
        {portraitNames.map((icon) => (
          <button
            key={icon}
            type="button"
            className={"icon selectable" + (icon === mine ? " selected" : "")}
            aria-label={getPortraitLabel(icon)}
            aria-pressed={icon === mine}
            disabled={icon !== mine && taken.includes(icon)}
            onClick={() =>
              icon !== mine &&
              props.sendWSCommand({ command: WSCommandType.SELECT_ICON, icon })
            }
          >
            <Face icon={icon} />
          </button>
        ))}
      </div>
    </ButtonPrompt>
  );
}
