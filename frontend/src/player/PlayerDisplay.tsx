import React, { ReactElement, useRef, useState } from "react";
import Player, { Presence } from "./Player";
import {
  PARAM_CHANCELLOR,
  PARAM_STATE,
  STATE_CHANCELLOR_NOMINATION,
  STATE_LEGISLATIVE_PRESIDENT,
  STATE_LEGISLATIVE_PRESIDENT_VETO,
  STATE_PP_PEEK,
  STATE_PP_ELECTION,
  STATE_PP_EXECUTION,
  STATE_PP_INVESTIGATE,
  STATE_POST_LEGISLATIVE,
  STATE_LEGISLATIVE_CHANCELLOR,
  STATE_CHANCELLOR_VOTING,
} from "../constants";
import { GameState } from "../types";

// <editor-fold desc="Player Filters">

export const DISABLE_NONE = () => {
  return "";
};

/**
 * Filter to disable only executed players.
 * @param name the name of the player
 * @param gameState the current game state.
 * @return {string} "po smrti" if the player is not alive,
 *                  "" otherwise.
 */
export const DISABLE_EXECUTED_PLAYERS = (
  name: string,
  gameState: GameState
) => {
  if (!gameState.players[name].alive) {
    return "po smrti";
  }
  return "";
};

/**
 * Filter to disable executed and investigated players.
 * @param name the name of the player
 * @param gameState the current game state.
 * @return {string} "po smrti" if the player is not alive,
 *                  "prověřeno" if the player has been investigated,
 *                  "" otherwise.
 */
export const DISABLE_INVESTIGATED_PLAYERS = (
  name: string,
  gameState: GameState
) => {
  if (!gameState.players[name].alive) {
    return "po smrti";
  } else if (gameState.players[name].investigated) {
    return "prověřeno";
  }
  return "";
};

/**
 * Filter to disable executed and investigated players.
 * @param name the name of the player
 * @param gameState the current game state.
 * @return {string} "po smrti" if the player is not alive,
 *                  "minulá vláda" if the player is-term limited
 *                  (the last elected chancellor and, if >5 players, the last elected president.)
 *                  "" otherwise.
 */
export const DISABLE_TERM_LIMITED_PLAYERS = (
  name: string,
  gameState: GameState
) => {
  // Count number of living players
  let livingPlayers = 0;
  for (let playerIndex in gameState.playerOrder) {
    let playerName = gameState.playerOrder[playerIndex];
    if (gameState.players[playerName].alive) {
      livingPlayers++;
    }
  }

  if (!gameState.players[name].alive) {
    return "po smrti";
  } else if (gameState.lastChancellor === name) {
    return "minulá vláda";
  } else if (gameState.lastPresident === name && livingPlayers > 5) {
    return "minulá vláda";
  } else {
    return "";
  }
};

// </editor-fold>

type PlayerDisplayProps = {
  user: string;
  gameState: GameState;
  players?: string[];
  playerDisabledFilter?: (playerName: string, gameState: GameState) => string;
  onSelection?: (playerName: string) => void;
  selection?: string;
  useAsButtons?: boolean;
  showVotes?: boolean;
  showLabels?: boolean;
  showRoles?: boolean;
  showBusy?: boolean;
  /** Whether to show who is connected. Needs a game state that is up to date. */
  showPresence?: boolean;
  includeUser?: boolean;
};

const defaultProps: Partial<PlayerDisplayProps> = {
  playerDisabledFilter: DISABLE_EXECUTED_PLAYERS,
  useAsButtons: false,
  includeUser: true,
  showVotes: false,
  showRoles: false,
  showLabels: true,
  showPresence: false,
};

/**
 * Displays a row of player icons and handles displaying busy status, votes, and roles where applicable.
 */
export default function PlayerDisplay(
  inputProps: PlayerDisplayProps
): ReactElement {
  const props = {
    ...defaultProps,
    ...inputProps,
  } as Required<PlayerDisplayProps>;

  const [isPlayingVoteAnimation, setIsPlayingVoteAnimation] = useState(false);
  // An array object that maps from each player's position in the order to
  // whether their vote should be shown. This allows the sequence to be animated.
  const [playerVotesVisible, setPlayerVotesVisible] = useState<number>(0);
  /** Timeouts for each player animation. Will be destroyed on reset. */
  const playerVoteAnimations = useRef<NodeJS.Timeout[]>([]);

  /**
   * Returns an array representing the player order.
   * Removes the player if props.includeUser is false.
   */
  const getPlayerOrder = (): string[] => {
    let basePlayers;
    if (props.players === undefined) {
      basePlayers = props.gameState.playerOrder;
    } else {
      basePlayers = props.players;
    }

    if (!props.includeUser) {
      // Remove the user from the players.
      return basePlayers.filter((player) => player !== props.user);
    }
    return basePlayers;
  };

  /**
   * Returns a set of players that should be considered 'busy', which is shown
   * on the UI with a (...) ellipses bubble. A player is considered
   * busy if the game is waiting for some input from them.
   */
  const getBusyPlayerSet = (): Set<string> => {
    const game = props.gameState;
    const busyPlayers = new Set<string>([]);
    switch (game[PARAM_STATE]) {
      case STATE_CHANCELLOR_NOMINATION:
      case STATE_LEGISLATIVE_PRESIDENT:
      case STATE_LEGISLATIVE_PRESIDENT_VETO:
      case STATE_PP_PEEK:
      case STATE_PP_ELECTION:
      case STATE_PP_EXECUTION:
      case STATE_PP_INVESTIGATE:
      case STATE_POST_LEGISLATIVE:
        busyPlayers.add(game.president);
        break;
      case STATE_LEGISLATIVE_CHANCELLOR:
        busyPlayers.add(game[PARAM_CHANCELLOR]);
        break;
      case STATE_CHANCELLOR_VOTING:
        let playerOrder = getPlayerOrder();
        let i = 0;
        for (i; i < game.playerOrder.length; i++) {
          let name = playerOrder[i];
          let isAlive = game.players[name].alive;
          if (!game.userVotes.hasOwnProperty(name) && isAlive) {
            // player has not voted (is not in the map of votes) and is alive
            busyPlayers.add(name);
          }
        }
        break;
      default: // This includes the victory states and setup.
        break;
    }
    return busyPlayers;
  };

  const getPresence = (name: string): Presence => {
    const { missing, replaced, bots } = props.gameState;
    return bots.includes(name)
      ? "bot"
      : replaced.includes(name)
      ? "stand-in"
      : missing.includes(name)
      ? "away"
      : "here";
  };

  /**
   * Called when the player is selected. Calls props.onSelection if the player is a valid choice.
   * @param name the name of the player.
   * @effects If the player should be disabled (ie, {@code props.playerDisabledFilter(name, gamestate) !== ""}), ignores the selection.
   *          If the player is already selected, ignores the selection.
   *          Otherwise, calls {@code.props.onSelection(name)}.
   */
  const onPlayerSelected = (name: string): void => {
    if (
      props.playerDisabledFilter &&
      props.playerDisabledFilter(name, props.gameState) === "" &&
      props.useAsButtons &&
      name !== props.selection
    ) {
      props.onSelection && props.onSelection(name);
    }
  };

  const renderPlayer = (playerName: string, index: number): JSX.Element => {
    const game = props.gameState;
    const { alive, id } = game.players[playerName];
    const isPresident = playerName === game.president;
    const isChancellor = playerName === game[PARAM_CHANCELLOR];
    // Skip votes for players that are not alive.
    const showVote = index < playerVotesVisible && alive;
    return (
      <li key={playerName}>
        <Player
          name={playerName}
          icon={game.icon[playerName]}
          isUser={playerName === props.user}
          presence={props.showPresence ? getPresence(playerName) : undefined}
          office={
            !props.showLabels
              ? undefined
              : isChancellor
              ? "kancléř"
              : isPresident
              ? "prezident"
              : undefined
          }
          officeClass={isChancellor ? "chancellor" : "president"}
          role={props.showRoles ? id : undefined}
          // Do not show while voting.
          isBusy={
            props.showBusy && !props.showVotes && busyPlayers.has(playerName)
          }
          disabledText={props.playerDisabledFilter(playerName, game)}
          vote={showVote ? game.userVotes[playerName] : undefined}
          isSelected={props.selection === playerName}
          onClick={
            props.useAsButtons ? () => onPlayerSelected(playerName) : undefined
          }
        />
      </li>
    );
  };

  /**
   * Creates the voting animation sequence.
   */
  const setupVoteAnimation = () => {
    const durationMs = 1000;
    const playerOrder = getPlayerOrder();
    const numVotes = playerOrder.length;
    const timePerPlayerMs = durationMs / numVotes;

    setPlayerVotesVisible(0);
    playerVoteAnimations.current = playerOrder.map((_playerName, index) => {
      return setTimeout(() => {
        setPlayerVotesVisible(index + 1);
      }, (index + 1) * timePerPlayerMs);
    });
  };

  const resetVoteAnimation = () => {
    playerVoteAnimations.current.forEach((timeout) => {
      clearTimeout(timeout);
    });
    playerVoteAnimations.current = [];
    setPlayerVotesVisible(0);
  };

  if (props.showVotes && !isPlayingVoteAnimation) {
    setIsPlayingVoteAnimation(true);
    setupVoteAnimation();
  } else if (!props.showVotes && isPlayingVoteAnimation) {
    setIsPlayingVoteAnimation(false);
    resetVoteAnimation();
  }

  const busyPlayers = getBusyPlayerSet();
  return <ul className="players">{getPlayerOrder().map(renderPlayer)}</ul>;
}
