import React, { Component } from "react";
import ButtonPrompt from "./ButtonPrompt";
import { SERVER_TIMEOUT } from "../constants";

import PolicyDisplay from "../util/PolicyDisplay";
import { PolicyType, SendWSCommand, WSCommandType } from "../types";

type PresidentLegislativePromptProps = {
  policyOptions: PolicyType[];
  sendWSCommand: SendWSCommand;
};

type PresidentLegislativePromptState = {
  selection: number | undefined;
  waitingForServer: boolean;
};

class PresidentLegislativePrompt extends Component<
  PresidentLegislativePromptProps,
  PresidentLegislativePromptState
> {
  constructor(props: PresidentLegislativePromptProps) {
    super(props);
    this.state = {
      selection: undefined,
      waitingForServer: false,
    };
    this.onButtonClick = this.onButtonClick.bind(this);
  }

  onButtonClick() {
    if (this.state.selection === undefined) {
      return;
    }
    // Lock the button so that it can't be pressed multiple times.
    this.setState({ waitingForServer: true });
    setTimeout(() => {
      this.setState({ waitingForServer: false });
    }, SERVER_TIMEOUT);

    // Contact the server using provided method.
    this.props.sendWSCommand({
      command: WSCommandType.REGISTER_PRESIDENT_CHOICE,
      choice: this.state.selection,
    });
  }

  render() {
    return (
      <ButtonPrompt
        label={"Projednávání zákonů"}
        headerText={
          "Vyber zákon, který odhodíš. Zbylé dva dostane kancléř."
        }
        buttonText={"Odhodit"}
        buttonOnClick={this.onButtonClick}
        buttonDisabled={
          this.state.selection === undefined || this.state.waitingForServer
        }
      >
        <PolicyDisplay
          policies={this.props.policyOptions}
          onClick={(index: number) => this.setState({ selection: index })}
          selection={this.state.selection}
        />
      </ButtonPrompt>
    );
  }
}

export default PresidentLegislativePrompt;
