import React, { Component } from "react";
import ButtonPrompt from "./ButtonPrompt";
import { SERVER_TIMEOUT } from "../constants";

import PolicyDisplay from "../util/PolicyDisplay";
import { PolicyType, SendWSCommand, WSCommandType } from "../types";

type ChancellorLegislativePromptProps = {
  policyOptions: PolicyType[];
  sendWSCommand: SendWSCommand;
  fascistPolicies: number;
  showError: (message: string) => void;
  enableVeto: boolean;
};

type ChancellorLegislativePromptState = {
  selection: number | undefined;
  waitingForServer: boolean;
};

class ChancellorLegislativePrompt extends Component<
  ChancellorLegislativePromptProps,
  ChancellorLegislativePromptState
> {
  constructor(props: ChancellorLegislativePromptProps) {
    super(props);
    this.state = {
      selection: undefined,
      waitingForServer: false,
    };
    this.onEnactButtonClick = this.onEnactButtonClick.bind(this);
    this.onVetoButtonClick = this.onVetoButtonClick.bind(this);
  }

  onEnactButtonClick() {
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
      command: WSCommandType.REGISTER_CHANCELLOR_CHOICE,
      choice: this.state.selection,
    });
  }

  onVetoButtonClick() {
    if (this.props.fascistPolicies === 5) {
      // If veto power is activated:
      // Lock the button so that it can't be pressed multiple times.
      this.setState({ waitingForServer: true });
      setTimeout(() => {
        this.setState({ waitingForServer: false });
      }, SERVER_TIMEOUT);

      this.props.sendWSCommand({
        command: WSCommandType.REGISTER_CHANCELLOR_VETO,
      });
    } else {
      // veto power is not activated
      this.props.showError(
        "Veto je možné až po 5. fašistickém zákonu."
      );
    }
  }

  render() {
    return (
      <ButtonPrompt
        label={"Projednávání zákonů"}
        renderHeader={() => (
          <>
            <p>Vyber zákon, který začne platit. Druhý odhodíš.</p>
            {this.props.enableVeto && (
              <p className="warning">
                Máš právo veta: když s ním prezident souhlasí, odhodí se oba
                zákony.
              </p>
            )}
          </>
        )}
        renderButton={() => (
          <>
            {this.props.enableVeto && (
              <button
                onClick={this.onVetoButtonClick}
                disabled={this.state.waitingForServer}
              >
                Navrhnout veto
              </button>
            )}
            <button
              className="primary"
              onClick={this.onEnactButtonClick}
              disabled={
                this.state.selection === undefined || this.state.waitingForServer
              }
            >
              Přijmout zákon
            </button>
          </>
        )}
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

export default ChancellorLegislativePrompt;
