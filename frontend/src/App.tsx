import React, { Component } from "react";
import "./fonts.css";
import "./theme.css";
import MaxLengthTextField from "./util/MaxLengthTextField";
import CustomAlert from "./custom-alert/CustomAlert";
import RoleAlert from "./custom-alert/RoleAlert";
import EventBar from "./event-bar/EventBar";

// TODO: replace constants with enums from types
import {
  PAGE,
  PARAM_USERNAMES,
  LOBBY_CODE_LENGTH,
  PARAM_STATE,
  STATE_CHANCELLOR_NOMINATION,
  STATE_CHANCELLOR_VOTING,
  STATE_LEGISLATIVE_PRESIDENT,
  STATE_LEGISLATIVE_CHANCELLOR,
  PARAM_PACKET_TYPE,
  PACKET_LOBBY,
  PACKET_GAME_STATE,
  PACKET_OK,
  STATE_SETUP,
  STATE_POST_LEGISLATIVE,
  STATE_LEGISLATIVE_PRESIDENT_VETO,
  STATE_PP_INVESTIGATE,
  STATE_PP_EXECUTION,
  STATE_PP_ELECTION,
  STATE_PP_PEEK,
  PLAYER_IS_ALIVE,
  STATE_FASCIST_VICTORY_ELECTION,
  STATE_FASCIST_VICTORY_POLICY,
  STATE_LIBERAL_VICTORY_EXECUTION,
  STATE_LIBERAL_VICTORY_POLICY,
  DEBUG,
  PARAM_ICON,
} from "./constants";

import PlayerDisplay, {
  DISABLE_EXECUTED_PLAYERS,
  DISABLE_NONE,
} from "./player/PlayerDisplay";
import StatusBar from "./status-bar/StatusBar";
import Board from "./board/Board";
import VotingPrompt from "./custom-alert/VotingPrompt";
import PresidentLegislativePrompt from "./custom-alert/PresidentLegislativePrompt";
import ChancellorLegislativePrompt from "./custom-alert/ChancellorLegislativePrompt";
import VetoPrompt from "./custom-alert/VetoPrompt";
import ElectionTrackerAlert from "./custom-alert/ElectionTrackerAlert";
import PolicyEnactedAlert from "./custom-alert/PolicyEnactedAlert";
import {
  SelectExecutionPrompt,
  SelectInvestigationPrompt,
  SelectNominationPrompt,
  SelectSpecialElectionPrompt,
} from "./custom-alert/SelectPlayerPrompt";
import ButtonPrompt from "./custom-alert/ButtonPrompt";
import PeekPrompt from "./custom-alert/PeekPrompt";
import InvestigationAlert from "./custom-alert/InvestigationAlert";
import Face, { defaultPortrait } from "./art/face";
import { Emblem, MaskedFace } from "./art/art";
import IconSelection from "./custom-alert/IconSelection";
import Player from "./player/Player";
import LoginPageContent from "./LoginPageContent";
import Cookies from "js-cookie";
import {
  GameState,
  LobbyState,
  PolicyType,
  Role,
  ServerRequestPayload,
  WSCommandType,
} from "./types";
import {
  checkLogin,
  createLobby,
  GameSocket,
  getLoginError,
  openSocket,
  restoreHostedLobby,
} from "./server/connection";
import { LoginStatus } from "./server/lobby";
import { loadSession, saveSession } from "./server/storage";
import { keepScreenOn } from "./util/wakeLock";
import InstallApp from "./util/InstallApp";
import MissingPlayers from "./player/MissingPlayers";
import RolePanel from "./player/RolePanel";
import { isVictoryState } from "./utils";

const EVENT_BAR_FADE_OUT_DURATION = 500;
const CUSTOM_ALERT_FADE_DURATION = 1000;

const DEFAULT_GAME_STATE: GameState = {
  liberalPolicies: 0,
  fascistPolicies: 0,
  discardSize: 0,
  drawSize: 17,
  players: {},
  playerOrder: [],
  state: LobbyState.SETUP,
  president: "",
  chancellor: "",
  electionTracker: 0,
  vetoOccurred: false,
  lastState: LobbyState.SETUP,
  lastChancellor: "",
  lastPresident: "",
  electionTrackerAdvanced: false,
  userVotes: {},
  presidentChoices: [],
  chancellorChoices: [],
  targetUser: "",
  lastPolicy: "",
  peek: [],
  icon: {},
  missing: [],
  replaced: [],
  bots: [],
};

const COOKIE_NAME = "name";
const COOKIE_LOBBY = "lobby";

if (DEBUG) {
  console.warn("Running in debug mode.");
}

// TODO: Turn App into a functional component
// TODO: Refactor out pages into separate components
// TODO: Refactor out AnimationQueue

// TODO: Remove this type and replace with actual state variables.
type AppState = {
  page: PAGE;
  joinName: string;
  joinLobby: string;
  joinError: string;
  createLobbyError: string;
  name: string;
  lobby: string;
  lobbyFromURL: boolean;
  usernames: string[];
  /** Members of the lobby who are not looking at the game right now. */
  missing: string[];
  icons: { [key: string]: string };
  gameState: GameState;
  /* Stores the last gameState[PARAM_STATE] value to check for changes. */
  lastState: any;
  liberalPolicies: number;
  fascistPolicies: number;
  /*The position of the election tracker, ranging from 0 to 3.*/
  electionTracker: number;
  showVotes: boolean;
  drawDeckSize: number;
  discardDeckSize: number;
  snackbarMessage: string;
  showAlert: boolean;
  alertContent: JSX.Element;
  showEventBar: boolean;
  eventBarMessage: string;
  statusBarText: string;
  allAnimationsFinished: boolean;
  /** A problem with the connection, shown on top of every page. */
  connectionNotice: string;
};

const defaultAppState: AppState = {
  page: PAGE.LOGIN,
  joinName: "",
  joinLobby: "",
  joinError: "",
  createLobbyError: "",
  name: "P1",
  lobby: "AAAAAA",
  lobbyFromURL: false,
  usernames: [],
  missing: [],
  icons: {},
  gameState: DEFAULT_GAME_STATE,
  lastState: {},
  liberalPolicies: 0,
  fascistPolicies: 0,
  electionTracker: 0,
  showVotes: false,
  drawDeckSize: 17,
  discardDeckSize: 0,
  snackbarMessage: "",
  showAlert: false,
  alertContent: <div />,
  showEventBar: false,
  eventBarMessage: "",
  statusBarText: "Hra začíná.",
  allAnimationsFinished: true,
  connectionNotice: "",
};

class App extends Component<{}, AppState> {
  websocket?: GameSocket = undefined;
  /** Whether the next game state should be shown as if entering the game. */
  isEnteringGame: boolean = true;
  snackbarMessages: number = 0;
  animationQueue: (() => void)[] = [];
  okMessageListeners: (() => void)[] = [];
  allAnimationsFinished: boolean = true;
  animationTimers: Set<NodeJS.Timeout> = new Set();

  // noinspection DuplicatedCode
  constructor(props: any) {
    super(props);

    let name = Cookies.get(COOKIE_NAME) ? Cookies.get(COOKIE_NAME) : "";
    let lobby = Cookies.get(COOKIE_LOBBY) ? Cookies.get(COOKIE_LOBBY) : "";

    this.state = {
      ...defaultAppState,
      joinName: name || "",
      joinLobby: lobby || "",
    };

    // These are necessary for handling class fields safely (ex: websocket)
    this.onClickLeaveLobby = this.onClickLeaveLobby.bind(this);
    this.onClickCopy = this.onClickCopy.bind(this);
    this.onClickStartGame = this.onClickStartGame.bind(this);
    this.sendWSCommand = this.sendWSCommand.bind(this);
    this.showSnackBar = this.showSnackBar.bind(this);
    this.onAnimationFinish = this.onAnimationFinish.bind(this);
    this.onGameStateChanged = this.onGameStateChanged.bind(this);
    this.hideAlertAndFinish = this.hideAlertAndFinish.bind(this);
    this.addAnimationToQueue = this.addAnimationToQueue.bind(this);
    this.clearAnimationQueue = this.clearAnimationQueue.bind(this);
    this.queueAlert = this.queueAlert.bind(this);
    this.showChangeIconAlert = this.showChangeIconAlert.bind(this);
    this.updateChangeIconAlert = this.updateChangeIconAlert.bind(this);
    this.onClickChangeIcon = this.onClickChangeIcon.bind(this);
  }

  componentDidMount() {
    this.tryResumeSession();
  }

  /////////// Server Communication
  // <editor-fold desc="Server Communication">

  /**
   * Returns to the lobby the player was in before the page was reloaded.
   * Phones do this on their own to pages that were left in the background.
   */
  async tryResumeSession() {
    const session = loadSession();
    const linkedLobby = new URLSearchParams(window.location.search).get(
      "lobby"
    );
    if (
      !session ||
      (linkedLobby && linkedLobby.toUpperCase() !== session.lobby) ||
      (session.isHost && !(await restoreHostedLobby(session.lobby)))
    ) {
      return;
    }
    this.openWebSocket(session.name, session.lobby);
  }

  /**
   * Connects to a lobby and opens the lobby page.
   * @param name the name of the user to connect with.
   * @param lobby the lobby to connect with.
   * @effects The connection reopens by itself whenever it is lost. Its messages are passed to
   *          this.onWebSocketMessage().
   */
  openWebSocket(name: string, lobby: string) {
    const ws = openSocket(name, lobby);
    this.websocket = ws;
    this.isEnteringGame = true;
    ws.onopen = () => {
      // Anything on the screen may be out of date, so start over.
      this.clearAlerts();
      this.isEnteringGame = true;
    };
    ws.onmessage = (message) => this.onWebSocketMessage(message);
    ws.onnotice = (notice) => this.setState({ connectionNotice: notice });
    ws.onclose = (reason) => this.returnToLogin(reason);

    this.setState({
      page: PAGE.LOBBY,
      name: name,
      lobby: lobby,
      usernames: [],
      joinName: "",
      joinLobby: "",
      joinError: "",
      createLobbyError: "",
      connectionNotice: "",
    });
    saveSession({ name, lobby, isHost: ws.isHost });
    keepScreenOn(true);
  }

  /**
   * Shows the login page after the connection ended for good.
   * @param error the reason to show, or an empty string if the user left.
   */
  returnToLogin(error: string) {
    this.websocket = undefined;
    saveSession(null);
    keepScreenOn(false);
    this.clearAlerts();
    this.setState({
      page: PAGE.LOGIN,
      joinName: this.state.name,
      joinLobby: this.state.lobby,
      joinError: error,
      connectionNotice: "",
      gameState: DEFAULT_GAME_STATE,
    });
  }

  onWebSocketMessage(message: any) {
    if (DEBUG) {
      console.log(message);
    }
    switch (message[PARAM_PACKET_TYPE]) {
      case PACKET_LOBBY:
        this.setState({
          usernames: message[PARAM_USERNAMES],
          missing: message.missing,
          icons: message[PARAM_ICON],
          page: PAGE.LOBBY,
          gameState: DEFAULT_GAME_STATE,
        });
        if (message[PARAM_ICON][this.state.name] === defaultPortrait) {
          this.showChangeIconAlert();
        }
        this.updateChangeIconAlert();
        break;

      case PACKET_GAME_STATE:
        if (this.state.page !== PAGE.GAME) {
          // Close the icon selection, which would hold up all animations.
          this.clearAlerts();
          this.isEnteringGame = true;
        }
        this.onGameStateChanged(message);
        this.setState({ gameState: message, page: PAGE.GAME });
        break;

      case PACKET_OK: // Traverse all listeners and call the functions.
        let i = 0;
        for (i; i < this.okMessageListeners.length && i < 1; i++) {
          this.okMessageListeners[i]();
        }
        this.okMessageListeners = []; // clear all listeners.
        break;

      default:
      // No action
    }
  }

  /**
   * Sends a specified command to the server.
   * @param request the command, including any parameters it needs.
   */
  sendWSCommand(request: ServerRequestPayload) {
    if (DEBUG) {
      console.log(JSON.stringify(request));
    }
    if (this.websocket !== undefined) {
      this.websocket.send(request);
    }
  }

  //</editor-fold>

  /////////////////// Login Page
  // <editor-fold desc="Login Page">

  /**
   * Updates the "Name" field under Join Game.
   * @param text the text to update the text field to.
   */
  updateJoinName = (text: string) => {
    this.setState({
      joinName: text,
    });
  };

  /**
   * Updates the Lobby field under Join Game.
   * @param text the text to update the text field to.
   */
  updateJoinLobby = (text: string) => {
    this.setState({
      joinLobby: text,
    });
  };

  shouldJoinButtonBeEnabled() {
    return (
      this.state.joinLobby.length === LOBBY_CODE_LENGTH &&
      this.state.joinName.length !== 0
    );
  }

  shouldCreateLobbyButtonBeEnabled() {
    return this.state.joinName.length !== 0;
  }

  /**
   * Checks the name and the lobby, then connects to the lobby.
   */
  onClickJoin = async () => {
    const { joinName, joinLobby } = this.state;
    this.setState({ joinError: "Připojuji se…", createLobbyError: "" });
    let status: LoginStatus;
    try {
      status = await checkLogin(joinName, joinLobby);
    } catch {
      this.setState({
        joinError: "Lobby neodpovídá. Zkontroluj připojení a zkus to znovu.",
      });
      return;
    }
    if (status !== LoginStatus.OK) {
      this.setState({ joinError: getLoginError(status, joinName) });
      return;
    }
    this.openWebSocket(joinName, joinLobby);
    // Save the username and lobby login
    Cookies.set(COOKIE_NAME, joinName, { expires: 7 });
    Cookies.set(COOKIE_LOBBY, joinLobby);
  };

  /**
   * Creates a new lobby in this browser and then connects to it.
   */
  onClickCreateLobby = async () => {
    const name = this.state.joinName;
    this.setState({ joinError: "", createLobbyError: "Zakládám lobby…" });
    try {
      const lobby = await createLobby();
      this.openWebSocket(name, lobby);
      // Save the username and lobby login
      Cookies.set(COOKIE_NAME, name, { expires: 7 });
      Cookies.set(COOKIE_LOBBY, lobby);
    } catch (error) {
      this.setState({ createLobbyError: (error as Error).message });
    }
  };

  renderLoginPage() {
    return (
      <main className="page narrow">
        <div className="lineup" aria-hidden="true">
          {["p1", "p2"].map((icon) => (
            <Face key={icon} icon={icon} />
          ))}
          <MaskedFace />
          {["p8", "p3"].map((icon) => (
            <Face key={icon} icon={icon} />
          ))}
        </div>
        <p className="lead">Jeden z vás je Hitler. Najdete ho včas?</p>

        <MaxLengthTextField
          label="Tvoje jméno"
          onChange={this.updateJoinName}
          value={this.state.joinName}
          maxLength={12}
          placeholder="Jak ti máme říkat"
        />
        <form
          className="join"
          onSubmit={(event) => {
            event.preventDefault();
            this.onClickJoin();
          }}
        >
          <MaxLengthTextField
            label="Kód lobby"
            onChange={this.updateJoinLobby}
            value={this.state.joinLobby}
            maxLength={LOBBY_CODE_LENGTH}
            isCode={true}
            placeholder="ABCD"
          />
          <button
            type="submit"
            className="primary"
            disabled={!this.shouldJoinButtonBeEnabled()}
          >
            Připojit se
          </button>
        </form>
        <p className="error" role="alert">
          {this.state.joinError}
        </p>

        <p className="or">nebo</p>
        <button
          onClick={this.onClickCreateLobby}
          disabled={!this.shouldCreateLobbyButtonBeEnabled()}
        >
          Založit lobby
        </button>
        <p className="error" role="alert">
          {this.state.createLobbyError}
        </p>
        <p className="muted">
          Hrát můžeš i sólo: do pěti hráčů doplní volná místa boti.
        </p>
        <InstallApp />
        <LoginPageContent />
      </main>
    );
  }

  //</editor-fold>

  /////////////////// Lobby Page
  //<editor-fold desc="Lobby Page">

  renderPlayerList() {
    return this.state.usernames.map((name: string, i: number) => (
      <li key={name}>
        <Player
          name={name}
          icon={this.state.icons[name]}
          isUser={name === this.state.name}
          presence={this.state.missing.includes(name) ? "away" : "here"}
          office={i === 0 ? "zakladatel" : undefined}
          officeClass="president"
        />
      </li>
    ));
  }

  onClickChangeIcon() {
    this.showChangeIconAlert();
  }

  updateChangeIconAlert() {
    this.setState({
      alertContent: (
        <IconSelection
          onConfirm={() => {
            this.clearAnimationQueue();
            this.hideAlertAndFinish();
          }}
          sendWSCommand={this.sendWSCommand}
          playerToIcon={this.state.icons}
          players={this.state.usernames}
          user={this.state.name}
        />
      ),
    });
  }

  showChangeIconAlert() {
    this.queueAlert(<div />, false); // false here prevents dialog from closing when server confirms selection
    this.updateChangeIconAlert();
  }

  /**
   * Determines whether the 'Start Game' button in the lobby should be enabled.
   */
  shouldStartGameBeEnabled() {
    // Verify that all players have icons
    for (let i = 0; i < this.state.usernames.length; i++) {
      if (this.state.icons[this.state.usernames[i]] === defaultPortrait) {
        return false;
      }
    }
    return true;
  }

  /**
   * Contacts the server and requests to start the game.
   */
  onClickStartGame() {
    this.sendWSCommand({ command: WSCommandType.START_GAME });
  }

  onClickLeaveLobby() {
    const question = this.websocket?.isHost
      ? "Hra běží v tvém prohlížeči. Opravdu ji ukončit všem?"
      : "Opravdu chceš odejít?";
    if (window.confirm(question)) {
      this.websocket?.leave();
      this.returnToLogin("");
    }
  }

  onClickCopy() {
    const text = document.getElementById("linkText") as HTMLInputElement | null;
    if (text === null) {
      return;
    }
    text.select();
    text.setSelectionRange(0, 999999);
    document.execCommand("copy");
    this.showSnackBar("Odkaz je ve schránce.");
  }

  showSnackBar(message: string) {
    this.setState({ snackbarMessage: message });
    let snackbar = document.getElementById("snackbar");
    if (snackbar === null) {
      return;
    }
    snackbar.className = "show";
    this.snackbarMessages++;
    setTimeout(() => {
      this.snackbarMessages--;
      if (this.snackbarMessages === 0) {
        snackbar!.className = snackbar!.className.replace("show", "");
      }
    }, 3000);
  }

  renderLobbyPage() {
    // The first player in the lobby is counted as the VIP.
    const isVIP =
      this.state.usernames.length > 0 &&
      this.state.usernames[0] === this.state.name;
    const areIconsChosen = this.shouldStartGameBeEnabled();
    return (
      <>
        <CustomAlert show={this.state.showAlert}>
          {this.state.alertContent}
        </CustomAlert>

        <main className="page lobby">
          <section className="invite">
            <p className="muted">Kód lobby</p>
            <p id="lobby-code">{this.state.lobby}</p>
            <input
              id="linkText"
              readOnly={true}
              aria-label="Odkaz do lobby"
              value={
                window.location.origin +
                window.location.pathname +
                "?lobby=" +
                this.state.lobby
              }
            />
            <button onClick={this.onClickCopy}>Zkopírovat pozvánku</button>
          </section>

          <section>
            <h2 id="lobby-player-count-text">
              Hráči <span>({this.state.usernames.length}/10)</span>
            </h2>
            <ul className="players">{this.renderPlayerList()}</ul>
            <button
              id="lobby-change-icon-button"
              onClick={this.onClickChangeIcon}
            >
              Změnit podobu
            </button>
          </section>

          <section className="lobby-actions">
            {isVIP ? (
              <button
                className="primary"
                onClick={this.onClickStartGame}
                disabled={!areIconsChosen}
              >
                Začít hru
              </button>
            ) : (
              <p>Hru spustí zakladatel.</p>
            )}
            <button onClick={this.onClickLeaveLobby}>Odejít</button>
            {!areIconsChosen && (
              <p className="muted">Čeká se, až si všichni vyberou podobu.</p>
            )}
            {this.state.usernames.length < 5 && (
              <p className="muted">Do pěti hráčů doplní volná místa boti.</p>
            )}
            {isVIP && (
              <p className="muted">
                Hra běží v tvém prohlížeči. Když ho dáš do pozadí, ostatním se
                zastaví, dokud se nevrátíš.
              </p>
            )}
          </section>
        </main>
        <div id="snackbar" role="status">
          {this.state.snackbarMessage}
        </div>
      </>
    );
  }

  //</editor-fold>

  /////////////////// Game Page
  //<editor-fold desc="Game Page">

  showExecutionResults(name: string, newState: GameState): void {
    if (name === newState.targetUser) {
      this.queueAlert(
        <ButtonPrompt
          label={"Právě tě popravili"}
          headerText={
            "Po smrti nemluvíš, nehlasuješ ani nekandiduješ. Svoji roli ostatním neprozrazuj."
          }
          buttonText={"Rozumím"}
          buttonOnClick={this.hideAlertAndFinish}
        />,
        false
      );
    } else {
      this.queueAlert(
        <ButtonPrompt
          label={"Poprava"}
          footerText={
            newState.targetUser +
            ": po smrti. Už nesmí mluvit, hlasovat ani kandidovat."
          }
          buttonOnClick={this.hideAlertAndFinish}
          buttonText={"Rozumím"}
        >
          <PlayerDisplay
            user={name}
            gameState={newState}
            showRoles={false}
            showLabels={false}
            playerDisabledFilter={DISABLE_EXECUTED_PLAYERS}
            players={[newState.targetUser!]}
          />
        </ButtonPrompt>,
        false
      );
    }
  }

  /**
   * Queues animations for when the game state has changed.
   * @param newState {Object} the new game state sent from the server.
   */
  onGameStateChanged(newState: GameState) {
    let oldState = this.state.gameState;
    if (this.isEnteringGame) {
      // Continue from what the player has already seen of this game, if anything.
      const isSameGame =
        oldState.playerOrder.join() === newState.playerOrder.join();
      oldState = {
        ...(isSameGame ? oldState : newState),
        state: LobbyState.SETUP,
      };
      this.isEnteringGame = false;
    }
    let name = this.state.name;
    let isPresident = this.state.name === newState.president;
    let isChancellor = this.state.name === newState.chancellor;
    let state = newState.state;

    // If last state was setup, which indicates that the client is re-entering the game or starting the game, then
    // we set the card count, liberal/fascist policy count, and the tracker.
    if (
      oldState.hasOwnProperty(PARAM_STATE) &&
      oldState[PARAM_STATE] === STATE_SETUP
    ) {
      this.setState({
        liberalPolicies: newState.liberalPolicies,
        fascistPolicies: newState.fascistPolicies,
        electionTracker: newState.electionTracker,
        drawDeckSize: newState.drawSize,
        discardDeckSize: newState.discardSize,
      });
    }

    // Check for changes in enacted policies and election tracker.
    const statesToShowPolicyFor = [
      LobbyState.POST_LEGISLATIVE,
      LobbyState.PP_INVESTIGATE,
      LobbyState.PP_EXECUTION,
      LobbyState.PP_ELECTION,
      LobbyState.PP_PEEK,
      LobbyState.FASCIST_VICTORY_POLICY,
      LobbyState.LIBERAL_VICTORY_POLICY,
    ];
    if (statesToShowPolicyFor.includes(state)) {
      // Check if the election tracker changed positions.
      if (newState.electionTracker !== oldState.electionTracker) {
        let newPos = newState.electionTracker;
        let advancedToThree = newPos === 0 && newState.electionTrackerAdvanced;
        // We ignore all resets to 0, unless that reset was caused by the election tracker reaching 3.
        if (newPos !== 0 || advancedToThree) {
          // If the last phase was voting, we failed due to voting. Therefore, show votes.
          if (oldState[PARAM_STATE] === STATE_CHANCELLOR_VOTING) {
            //this.queueAlert(<RoleAlert onClick={this.hideAlertAndFinish} />);
            this.addAnimationToQueue(() => this.showVotes(newState));
          }

          let trackerPosition = newPos;
          if (advancedToThree) {
            // If the tracker was reset because it advanced to 3, show it moving to 3 in the dialog box.
            trackerPosition = 3;
          }
          this.queueAlert(
            <ElectionTrackerAlert
              trackerPosition={trackerPosition}
              closeAlert={this.hideAlertAndFinish}
            />
          );
        }
      }

      let liberalChanged =
        newState.liberalPolicies !== oldState.liberalPolicies;
      let fascistChanged =
        newState.fascistPolicies !== oldState.fascistPolicies;

      if (liberalChanged || fascistChanged) {
        // Show an alert with the new policy
        this.queueAlert(
          <PolicyEnactedAlert
            hideAlert={this.hideAlertAndFinish}
            policyType={newState.lastPolicy as PolicyType}
          />
        );
      }

      // Update the decks, board with the new policies / election tracker.
      this.addAnimationToQueue(() => {
        this.setState({
          liberalPolicies: newState.liberalPolicies,
          fascistPolicies: newState.fascistPolicies,
          electionTracker: newState.electionTracker,
        });
        this.addAnimationStep(() => this.onAnimationFinish(), 500);
      });
    }

    // Check for state change
    if (newState[PARAM_STATE] !== oldState[PARAM_STATE]) {
      // state has changed
      switch (newState[PARAM_STATE]) {
        case STATE_CHANCELLOR_NOMINATION:
          if (
            newState.electionTracker === 0 &&
            newState.liberalPolicies === 0 &&
            newState.fascistPolicies === 0
          ) {
            // If the game has just started (everything in default state), show the player's role.
            this.queueAlert(
              <RoleAlert
                gameState={newState}
                name={name}
                onClick={() => {
                  this.hideAlertAndFinish();
                }}
              />,
              false
            );
          }

          this.queueEventUpdate("Návrh kancléře");
          this.queueStatusMessage(
            `Prezident vybírá kancléře: ${newState.president}.`
          );

          if (isPresident) {
            //Show the chancellor nomination window.
            this.queueAlert(
              SelectNominationPrompt(name, newState, this.sendWSCommand)
            );
          }

          break;

        case STATE_CHANCELLOR_VOTING:
          this.setState({ statusBarText: "" });
          this.queueEventUpdate("Hlasování");
          this.queueStatusMessage("Čeká se, až všichni odhlasují.");
          // Check if the player is dead or has already voted-- if so, do not show the voting prompt.
          if (
            newState.players[name][PLAYER_IS_ALIVE] &&
            !Object.keys(newState.userVotes).includes(name)
          ) {
            this.queueAlert(
              <VotingPrompt
                gameState={newState}
                sendWSCommand={this.sendWSCommand}
                user={this.state.name}
              />,
              true
            );
          }

          break;

        case STATE_LEGISLATIVE_PRESIDENT:
          // The vote completed, so show the votes.
          this.addAnimationToQueue(() => this.showVotes(newState));
          this.queueEventUpdate("Projednávání zákonů");

          // TODO: Animate cards being pulled from the draw deck for all users.

          this.queueStatusMessage(
            `Prezident odhazuje jeden ze tří zákonů: ${newState.president}.`
          );

          if (isPresident) {
            if (!newState.presidentChoices) {
              throw new Error("President choices not found.");
            }
            this.queueAlert(
              <PresidentLegislativePrompt
                policyOptions={newState.presidentChoices}
                sendWSCommand={this.sendWSCommand}
              />
            );
          }

          break;

        case STATE_LEGISLATIVE_CHANCELLOR:
          this.queueStatusMessage(
            `Kancléř vybírá ze dvou zákonů: ${newState.chancellor}.`
          );
          if (isChancellor) {
            if (!newState.chancellorChoices) {
              throw new Error("Chancellor choices not found.");
            }
            this.queueAlert(
              <ChancellorLegislativePrompt
                fascistPolicies={newState.fascistPolicies}
                showError={(message: string) =>
                  this.setState({ snackbarMessage: message })
                }
                policyOptions={newState.chancellorChoices}
                sendWSCommand={this.sendWSCommand}
                // Disable if veto has already happened
                enableVeto={
                  newState.fascistPolicies === 5 && !newState.vetoOccurred
                }
              />
            );
          }
          break;

        case STATE_LEGISLATIVE_PRESIDENT_VETO:
          this.queueStatusMessage(
            `Kancléř navrhuje veto. Rozhoduje prezident: ${newState.president}.`
          );
          if (isPresident) {
            this.queueAlert(
              <VetoPrompt
                sendWSCommand={this.sendWSCommand}
                electionTracker={newState.electionTracker}
              />,
              true
            );
          }
          break;

        case STATE_PP_PEEK:
          this.queueEventUpdate("Pravomoc prezidenta");
          this.queueStatusMessage(
            "Nahlédnutí: prezident si prohlíží tři vrchní zákony."
          );
          if (isPresident) {
            if (!newState.peek) {
              throw new Error("Peek policies not found.");
            }
            this.queueAlert(
              <PeekPrompt
                policies={newState.peek}
                sendWSCommand={this.sendWSCommand}
              />,
              true
            );
          }
          break;

        case STATE_PP_ELECTION:
          this.queueEventUpdate("Pravomoc prezidenta");
          this.queueStatusMessage(
            "Zvláštní volba: prezident vybírá svého nástupce."
          );
          if (isPresident) {
            this.queueAlert(
              SelectSpecialElectionPrompt(name, newState, this.sendWSCommand)
            );
          }
          break;

        case STATE_PP_EXECUTION:
          this.queueEventUpdate("Pravomoc prezidenta");
          this.queueStatusMessage("Poprava: prezident vybírá, kdo zemře.");
          if (isPresident) {
            this.queueAlert(
              SelectExecutionPrompt(name, newState, this.sendWSCommand),
              true
            );
          }
          break;

        case STATE_PP_INVESTIGATE:
          this.queueEventUpdate("Pravomoc prezidenta");
          this.queueStatusMessage("Prověrka: prezident vybírá, koho prověří.");
          if (isPresident) {
            this.queueAlert(
              SelectInvestigationPrompt(name, newState, this.sendWSCommand)
            );
          }
          break;

        case STATE_POST_LEGISLATIVE:
          // Show results of any special elections, executions, or investigations.
          switch (newState.lastState) {
            case STATE_PP_ELECTION:
              if (!isPresident) {
                this.queueAlert(
                  <ButtonPrompt
                    label={"Zvláštní volba"}
                    footerText={
                      `Příštím prezidentem bude ${newState.targetUser}. ` +
                      "Potom se pokračuje v původním pořadí."
                    }
                    buttonText={"Rozumím"}
                    buttonOnClick={this.hideAlertAndFinish}
                  >
                    <PlayerDisplay
                      user={name}
                      gameState={newState}
                      showLabels={false}
                      players={[newState.targetUser!]}
                    />
                  </ButtonPrompt>,
                  false
                );
              }
              break;
            case STATE_PP_EXECUTION:
              // If player was executed
              this.showExecutionResults(name, newState);
              break;
            case STATE_PP_INVESTIGATE:
              if (!isPresident) {
                let isTarget = newState.targetUser === name;
                let footerText = isTarget
                  ? `Prezident tě prověřuje. ${newState.president} teď zná tvoji stranu.`
                  : `${newState.president} teď ví, ke které straně patří ${newState.targetUser}.`;
                this.queueAlert(
                  <ButtonPrompt
                    label={"Prověrka"}
                    footerText={footerText}
                    buttonOnClick={this.hideAlertAndFinish}
                    buttonText={"Rozumím"}
                  >
                    <PlayerDisplay
                      user={name}
                      gameState={newState}
                      showLabels={false}
                      players={[newState.targetUser!]}
                    />
                  </ButtonPrompt>,
                  true
                );
              } else if (newState.investigation) {
                this.queueAlert(
                  <InvestigationAlert
                    party={newState.investigation}
                    target={newState.targetUser!}
                    hideAlert={this.hideAlertAndFinish}
                  />,
                  false
                );
              }
              break;
            case STATE_PP_PEEK: // No additional case is necessary for peeking.
            default:
          }

          this.queueStatusMessage(
            isPresident
              ? "Jsi prezident. Až si všechno řeknete, ukonči kolo."
              : `Čeká se, až prezident ukončí kolo: ${newState.president}.`
          );
          break;

        case STATE_LIBERAL_VICTORY_EXECUTION:
        case STATE_FASCIST_VICTORY_ELECTION:
        case STATE_FASCIST_VICTORY_POLICY:
        case STATE_LIBERAL_VICTORY_POLICY:
          // Show normal enactments when victory events happen.
          if (newState.state === STATE_LIBERAL_VICTORY_EXECUTION) {
            this.showExecutionResults(name, newState);
          }
          if (newState.state === STATE_FASCIST_VICTORY_ELECTION) {
            this.addAnimationToQueue(() => this.showVotes(newState));
          }
          // Policies will already be shown for policy-based victories.
          // If the game was won via election, show the votes.

          // Divide fascist and liberal players.
          const fascistPlayers: string[] = [];
          const liberalPlayers: string[] = [];
          newState.playerOrder.forEach((player) => {
            const role = newState.players[player].id;
            if (role === Role.FASCIST || role === Role.HITLER) {
              fascistPlayers.push(player);
            } else {
              liberalPlayers.push(player);
            }
          });

          const didFascistsWin =
            state === LobbyState.FASCIST_VICTORY_ELECTION ||
            state === LobbyState.FASCIST_VICTORY_POLICY;
          const players = didFascistsWin
            ? fascistPlayers.concat(liberalPlayers)
            : liberalPlayers.concat(fascistPlayers);
          const victoryMessages: Record<string, string> = {
            [STATE_FASCIST_VICTORY_POLICY]: "Fašisté prosadili šest zákonů.",
            [STATE_FASCIST_VICTORY_ELECTION]: `Hitler se stal kancléřem: ${newState.chancellor}.`,
            [STATE_LIBERAL_VICTORY_POLICY]: "Liberálové prosadili pět zákonů.",
            [STATE_LIBERAL_VICTORY_EXECUTION]: `Liberálové popravili Hitlera: ${newState.targetUser}.`,
          };
          this.addAnimationToQueue(() => {
            this.setState({
              alertContent: (
                <ButtonPrompt
                  renderLabel={() => (
                    <div
                      id="victory-header"
                      className={didFascistsWin ? "fascist" : "liberal"}
                    >
                      <Emblem
                        role={didFascistsWin ? Role.FASCIST : Role.LIBERAL}
                      />
                      <div>
                        <h2>
                          {didFascistsWin
                            ? "Vyhráli fašisté"
                            : "Vyhráli liberálové"}
                        </h2>
                        <p>{victoryMessages[newState.state]}</p>
                      </div>
                    </div>
                  )}
                  buttonText={"Zpět do lobby"}
                  buttonOnClick={() => {
                    this.openWebSocket(this.state.name, this.state.lobby);
                    this.hideAlertAndFinish();
                    this.setState({
                      page: PAGE.LOBBY,
                      gameState: DEFAULT_GAME_STATE,
                      liberalPolicies: 0,
                      fascistPolicies: 0,
                      electionTracker: 0,
                      drawDeckSize: 17,
                      discardDeckSize: 0,
                    });
                  }}
                >
                  <PlayerDisplay
                    players={players}
                    playerDisabledFilter={DISABLE_NONE}
                    showRoles={true}
                    showLabels={false}
                    useAsButtons={false}
                    user={this.state.name}
                    gameState={newState}
                  />
                </ButtonPrompt>
              ),
              showAlert: true,
            });
          });
          this.websocket?.close();
          break;

        default:
        // Do nothing
      }
    }

    // Update the draw decks
    this.addAnimationToQueue(() => {
      this.setState({
        drawDeckSize: newState.drawSize,
        discardDeckSize: newState.discardSize,
      });
      this.onAnimationFinish();
    });
  }

  //// Animation Handling
  // <editor-fold desc="Animation Handling">

  /**
   * Plays the next animation in the queue if it exists.
   * @effects If {@code this.animationQueue} is not empty,
   *          removes the function at the front of the animation queue and calls it.
   */
  onAnimationFinish() {
    if (this.animationQueue.length > 0) {
      let func = this.animationQueue.shift();
      if (func !== undefined) {
        func(); //call the function.
      }
    } else {
      // the animation queue is empty, so we set a flag.
      this.allAnimationsFinished = true;
      this.setState({ allAnimationsFinished: true });
    }
  }

  /**
   * Clears the animation queue and ends any currently playing animations.
   */
  clearAnimationQueue() {
    this.allAnimationsFinished = true;
    this.setState({ allAnimationsFinished: true });
    this.animationQueue = [];
    this.animationTimers.forEach((timer) => clearTimeout(timer));
    this.animationTimers.clear();
  }

  /**
   * Clears the animation queue and everything it is currently showing.
   */
  clearAlerts() {
    this.clearAnimationQueue();
    this.okMessageListeners = [];
    this.setState({
      showAlert: false,
      alertContent: <div />,
      showEventBar: false,
      showVotes: false,
    });
  }

  /**
   * Runs a step of an animation after a delay, unless the animations are cleared before that.
   */
  addAnimationStep(func: () => void, delay: number) {
    const timer = setTimeout(() => {
      this.animationTimers.delete(timer);
      func();
    }, delay);
    this.animationTimers.add(timer);
  }

  /**
   * Adds the specified animation to the end of the queue.
   * @param func {function} the function to add to the animation queue.
   * @effects Adds the function to the back of the animation queue. If no animations are currently playing,
   *          starts the specified animation.
   */
  addAnimationToQueue(func: () => void) {
    this.animationQueue.push(func);
    if (this.allAnimationsFinished) {
      this.allAnimationsFinished = false;
      this.setState({ allAnimationsFinished: false });
      let func = this.animationQueue.shift();
      if (func !== undefined) {
        func(); //call the function.
      }
    }
  }

  showVotes(newState: GameState) {
    this.setState({ statusBarText: "Sčítají se hlasy…" });
    this.addAnimationStep(() => {
      this.setState({ showVotes: true });
    }, 1000);
    // Calculate final result:

    let noVotes = 0;
    let yesVotes = 0;
    Object.values(newState.userVotes).forEach((value) => {
      if (value) {
        yesVotes++;
      } else {
        noVotes++;
      }
    });
    this.addAnimationStep(() => {
      if (yesVotes > noVotes) {
        this.setState({
          statusBarText: `Vláda prošla, ${yesVotes} : ${noVotes}.`,
        });
      } else {
        this.setState({
          statusBarText: `Vláda neprošla, ${yesVotes} : ${noVotes}.`,
        });
      }
    }, 2000);
    this.addAnimationStep(
      () => this.setState({ showVotes: false, statusBarText: "" }),
      6000
    );
    this.addAnimationStep(() => {
      this.onAnimationFinish();
    }, 6500);
  }

  /**
   * Adds a listener to be called when the server returns an 'OK' status.
   * @param func The function to be called.
   * @effects adds the listener to the queue of functions. When the server returns an 'OK' status, all of the
   *          listeners will be called and then cleared from the queue.
   */
  addServerOKListener(func: () => void) {
    this.okMessageListeners.push(func);
  }

  /**
   * Hides the CustomAlert and marks this animation as finished.
   * @param delayExit {boolean} When true, delays advancing the animation queue until after the alert is hidden.
   * @effects: Sets {@code this.state.showAlert} to false and hides the CustomAlert.
   *           If delayExit is true, waits until the CustomAlert is done hiding before advancing the animation queue.
   *           Otherwise, immediately queues the next animation.
   */
  hideAlertAndFinish(delayExit = true) {
    this.setState({ showAlert: false });
    if (delayExit) {
      this.addAnimationStep(() => {
        this.setState({ alertContent: <div /> }); // reset the alert box contents
        this.onAnimationFinish();
      }, CUSTOM_ALERT_FADE_DURATION);
    } else {
      this.setState({ alertContent: <div /> });
      this.onAnimationFinish();
    }
  }

  /**
   * Shows the eventBar for a set period of time.
   * @param message {String} the message for the Event Bar to be fully visible.
   * @param duration {Number} the duration (in ms) for the Event Bar to be visible. (default is 3000 ms).
   * @effects Adds a function to the animation queue that, when called, shows the EventBar with the given message
   *          for {@code duration} ms, then advances to the next animation when finished.
   */
  queueEventUpdate(message: string, duration = 2000) {
    this.addAnimationToQueue(() => {
      this.setState({
        showEventBar: true,
        eventBarMessage: message,
      });
      this.addAnimationStep(() => {
        this.setState({ showEventBar: false });
      }, duration);
      this.addAnimationStep(() => {
        this.onAnimationFinish();
      }, duration + EVENT_BAR_FADE_OUT_DURATION);
    });
  }

  /**
   * Adds a CustomAlert to the animation queue.
   * @param content {html} the contents to be shown in the AlertBox.
   * @param closeOnOK {boolean} whether to close the alert when the server responds with an ok message. (default = true)
   * @effects Adds a new function to the animation queue that, when called, causes a CustomAlert with the
   *          given {@code content} to appear. If {@code closeOnOK} is true, once shown, the alert box will
   *          be closed when the server responds with an 'ok' to any command. (There will be a short delay before the
   *          animation queue advances if not waiting for a server response.)
   */
  queueAlert(content: React.JSX.Element, closeOnOK = true) {
    this.addAnimationToQueue(() => {
      this.setState({
        alertContent: content,
        showAlert: true,
      });
      if (closeOnOK) {
        // Remove the exit delay if waiting for the server response, because otherwise the player will lag
        // behind everyone else.
        this.addServerOKListener(() => this.hideAlertAndFinish(false));
      }
    });
  }

  /**
   * Adds an update to the status message to the animation queue.
   * @param message {String} the text for the status bar to display.
   * @effects Adds a new function to the animation queue that, when called, updates {@code this.state.statusBarText} to
   *          the message provided then instantly advances the animation queue.
   */
  queueStatusMessage(message: string) {
    this.addAnimationToQueue(() => {
      this.setState({ statusBarText: message });
      this.onAnimationFinish();
    });
  }

  // </editor-fold>

  /**
   * Renders the game page.
   */
  renderGamePage() {
    const { gameState, name } = this.state;
    const canEndTerm =
      gameState.state === LobbyState.POST_LEGISLATIVE &&
      name === gameState.president &&
      this.state.allAnimationsFinished;
    return (
      <>
        <CustomAlert show={this.state.showAlert}>
          {this.state.alertContent}
        </CustomAlert>

        <EventBar
          show={this.state.showEventBar}
          message={this.state.eventBarMessage}
        />

        <main className="page game">
          <div className="people">
            <StatusBar text={this.state.statusBarText} isMine={canEndTerm}>
              {canEndTerm && (
                <button
                  id="end-term"
                  className="primary"
                  onClick={() =>
                    this.sendWSCommand({ command: WSCommandType.END_TERM })
                  }
                >
                  Ukončit kolo
                </button>
              )}
            </StatusBar>
            <PlayerDisplay
              gameState={gameState}
              user={name}
              showVotes={this.state.showVotes}
              showBusy={this.state.allAnimationsFinished} // Only show busy when there isn't an active animation.
              showPresence={true}
              playerDisabledFilter={DISABLE_EXECUTED_PLAYERS}
            />
            <MissingPlayers
              gameState={gameState}
              isHost={!!this.websocket?.isHost}
              sendWSCommand={this.sendWSCommand}
            />
          </div>

          <Board
            numPlayers={gameState.playerOrder.length}
            numFascistPolicies={this.state.fascistPolicies}
            numLiberalPolicies={this.state.liberalPolicies}
            electionTracker={this.state.electionTracker}
            drawDeckSize={this.state.drawDeckSize}
            discardDeckSize={this.state.discardDeckSize}
          />

          <p id="game-footer">
            Lobby {this.state.lobby}
            <button className="quiet" onClick={this.onClickLeaveLobby}>
              Odejít ze hry
            </button>
          </p>
        </main>
        <div id="snackbar" role="status">
          {this.state.snackbarMessage}
        </div>
      </>
    );
  }

  //</editor-fold>

  render() {
    // Check URL params. If joining from a lobby link, open the lobby with the given code.
    let url = window.location.search;
    let lobby = new URLSearchParams(url).get("lobby");
    if (lobby !== null && !this.state.lobbyFromURL) {
      this.setState({
        joinLobby: lobby.toUpperCase().substr(0, 4),
        lobbyFromURL: true,
      });
    }

    let page_render;
    switch (this.state.page) {
      case PAGE.LOBBY:
        page_render = this.renderLobbyPage();
        break;
      case PAGE.GAME:
        page_render = this.renderGamePage();
        break;
      case PAGE.LOGIN: // login is default
      default:
        page_render = this.renderLoginPage();
    }
    return (
      <>
        <div id="top-bar">
          <header>
            <h1>
              <img src="logo192.png" alt="" width="36" height="36" />
              Secret Hitler
            </h1>
            {this.state.page === PAGE.GAME &&
              this.state.gameState.players[this.state.name] &&
              !isVictoryState(this.state.gameState.state) && (
                <RolePanel
                  gameState={this.state.gameState}
                  user={this.state.name}
                />
              )}
          </header>
          {this.state.connectionNotice !== "" && (
            <p id="connection-notice" role="status">
              {this.state.connectionNotice}
            </p>
          )}
        </div>
        {page_render}
      </>
    );
  }
}

export default App;
