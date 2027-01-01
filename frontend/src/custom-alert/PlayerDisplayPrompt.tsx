import React, { ReactElement, ReactNode, useState } from "react";
import PlayerDisplay from "../player/PlayerDisplay";
import { GameState } from "../types";
import ButtonPrompt from "./ButtonPrompt";

type PlayerDisplayPromptProps = {
  user: string;
  gameState: GameState;
  includeUser: boolean;
  disabledFilter: (name: string, state: GameState) => string;
  label?: string;
  headerText?: string;
  renderHeader?: () => ReactNode;
  buttonText?: string;
  buttonOnClick: (name: string) => void;
  buttonDisabled: boolean;
};

/** Lets the player choose one of the others. */
export default function PlayerDisplayPrompt(
  props: PlayerDisplayPromptProps
): ReactElement {
  const [selection, setSelection] = useState<string | undefined>(undefined);
  return (
    <ButtonPrompt
      label={props.label}
      headerText={props.headerText}
      renderHeader={props.renderHeader}
      buttonText={props.buttonText}
      buttonDisabled={selection === undefined || props.buttonDisabled}
      buttonOnClick={() => props.buttonOnClick(selection!)}
    >
      <PlayerDisplay
        gameState={props.gameState}
        user={props.user}
        includeUser={props.includeUser}
        useAsButtons={true}
        playerDisabledFilter={props.disabledFilter}
        showLabels={false}
        selection={selection}
        onSelection={setSelection}
      />
    </ButtonPrompt>
  );
}
