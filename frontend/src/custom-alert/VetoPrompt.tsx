import React, { Component } from "react";
import ButtonPrompt from "./ButtonPrompt";
import { SERVER_TIMEOUT } from "../constants";
import { SendWSCommand, WSCommandType } from "../types";

type VetoPromptProps = {
  sendWSCommand: SendWSCommand;
  electionTracker: number;
};

type VetoPromptState = {
  waitingForServer: boolean;
};

class VetoPrompt extends Component<VetoPromptProps, VetoPromptState> {
  constructor(props: VetoPromptProps) {
    super(props);
    this.state = {
      waitingForServer: false,
    };
  }

  onButtonClick(accepted: boolean) {
    this.setState({ waitingForServer: true });
    setTimeout(
      () => this.setState({ waitingForServer: false }),
      SERVER_TIMEOUT
    );

    this.props.sendWSCommand({
      command: WSCommandType.REGISTER_PRESIDENT_VETO,
      veto: accepted,
    });
  }

  render() {
    return (
      <ButtonPrompt
        label={"Návrh na veto"}
        renderHeader={() => (
          <>
            <p>Kancléř chce oba zákony vetovat. Souhlasíš?</p>
            <p className={this.props.electionTracker === 2 ? "warning" : ""}>
              {this.props.electionTracker === 2
                ? "Když veto přijmeš, začne hned platit vrchní zákon z balíčku."
                : "Když veto přijmeš, oba zákony se odhodí a přibude neúspěšná vláda."}
            </p>
            <p>Když ho odmítneš, kancléř musí jeden zákon přijmout.</p>
          </>
        )}
        renderButton={() => (
          <>
            <button
              onClick={() => this.onButtonClick(false)}
              disabled={this.state.waitingForServer}
            >
              Odmítnout
            </button>
            <button
              className="primary"
              onClick={() => this.onButtonClick(true)}
              disabled={this.state.waitingForServer}
            >
              Přijmout veto
            </button>
          </>
        )}
      />
    );
  }
}

export default VetoPrompt;
