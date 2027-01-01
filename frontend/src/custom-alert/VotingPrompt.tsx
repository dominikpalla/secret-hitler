import React, { Component } from "react";
import ButtonPrompt from "./ButtonPrompt";
import { SERVER_TIMEOUT } from "../constants";
import { Ballot } from "../art/art";
import Face from "../art/face";
import { GameState, SendWSCommand, WSCommandType } from "../types";

type VotingPromptProps = {
  gameState: GameState;
  sendWSCommand: SendWSCommand;
  user: string;
};

type VotingPromptState = {
  selection?: string;
  waitingForServer: boolean;
};

class VotingPrompt extends Component<VotingPromptProps, VotingPromptState> {
  timeoutID: NodeJS.Timeout | undefined;

  constructor(props: VotingPromptProps) {
    super(props);
    this.state = {
      selection: undefined,
      waitingForServer: false,
    };
    this.onButtonClick = this.onButtonClick.bind(this);
  }

  /**
   * Called when the confirm button is clicked.
   * @effects Attempts to send the server a command with the player's vote, and locks access to the button
   *          for {@code SERVER_TIMEOUT} ms.
   */
  onButtonClick() {
    // Lock the button so that it can't be pressed multiple times.
    this.timeoutID = setTimeout(() => {
      this.setState({ waitingForServer: false });
    }, SERVER_TIMEOUT);
    this.setState({ waitingForServer: true });

    // Contact the server using provided method.
    this.props.sendWSCommand({
      command: WSCommandType.REGISTER_VOTE,
      vote: this.state.selection === "yes",
    });
  }

  componentWillUnmount() {
    clearTimeout(this.timeoutID);
  }

  render() {
    const { president, chancellor, icon, fascistPolicies, electionTracker } =
      this.props.gameState;
    return (
      <ButtonPrompt
        label={"Hlasování o vládě"}
        renderHeader={() => (
          <>
            <div className="cabinet">
              {[president, chancellor].map((name, i) => (
                <figure key={name}>
                  <Face icon={icon[name]} />
                  <figcaption>
                    <small>{i === 0 ? "prezident" : "kancléř"}</small>
                    <b>{name}</b>
                  </figcaption>
                </figure>
              ))}
            </div>
            <p>Vláda projde, když je pro víc než polovina hráčů.</p>
            {fascistPolicies >= 3 && (
              <p className="warning">
                Jestli je kancléřem Hitler a vláda projde, fašisté vyhrají.
              </p>
            )}
            {electionTracker === 2 && (
              <p className="warning">
                Jestli vláda neprojde, začne hned platit vrchní zákon z balíčku.
              </p>
            )}
          </>
        )}
        buttonText={"Hlasovat"}
        buttonDisabled={
          this.state.selection === undefined || this.state.waitingForServer
        }
        buttonOnClick={this.onButtonClick}
      >
        <div className="ballots">
          {["yes", "no"].map((choice) => (
            <button
              key={choice}
              type="button"
              className={
                "ballot selectable" +
                (this.state.selection === choice ? " selected" : "")
              }
              aria-label={choice === "yes" ? "Ano" : "Ne"}
              aria-pressed={this.state.selection === choice}
              onClick={() => this.setState({ selection: choice })}
            >
              <Ballot vote={choice === "yes"} />
            </button>
          ))}
        </div>
      </ButtonPrompt>
    );
  }
}

export default VotingPrompt;
