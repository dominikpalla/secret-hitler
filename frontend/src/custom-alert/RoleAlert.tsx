import React, { ReactElement, useState } from "react";
import { Paper } from "../art/art";
import RoleInfo from "../player/RoleInfo";
import { GameState } from "../types";
import useHideWhenAway from "../util/useHideWhenAway";
import ButtonPrompt from "./ButtonPrompt";

type RoleAlertProps = {
  name: string;
  gameState: GameState;
  onClick: () => void;
};

/** Deals the secret role at the start of the game, face down. */
export default function RoleAlert(props: RoleAlertProps): ReactElement {
  const [isOpen, setIsOpen] = useState(false);
  useHideWhenAway(() => setIsOpen(false));
  return (
    <ButtonPrompt
      label="Tvoje tajná role"
      renderHeader={() =>
        isOpen ? (
          <RoleInfo gameState={props.gameState} user={props.name} />
        ) : (
          <button className="sealed-role" onClick={() => setIsOpen(true)}>
            <Paper />
            <span>Ukázat moji roli</span>
          </button>
        )
      }
      footerText="Dej pozor, ať ti nikdo nekouká do telefonu. Roli si kdykoli znovu ukážeš nahoře tlačítkem Moje role."
      buttonText={isOpen ? "Skrýt a hrát" : "Hrát"}
      buttonOnClick={props.onClick}
    />
  );
}
