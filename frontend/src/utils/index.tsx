import { GameState, LobbyState, PolicyType, Role } from "../types";

export const isVictoryState = (lobbyState: LobbyState): boolean => {
  return (
    lobbyState === LobbyState.FASCIST_VICTORY_ELECTION ||
    lobbyState === LobbyState.FASCIST_VICTORY_POLICY ||
    lobbyState === LobbyState.LIBERAL_VICTORY_EXECUTION ||
    lobbyState === LobbyState.LIBERAL_VICTORY_POLICY
  );
};

/** In small games, the only fascist knows who Hitler is. */
export const doFascistsKnowHitler = (gameState: GameState): boolean =>
  gameState.playerOrder.length <= 6;

export const ROLE_NAMES: Record<Role, string> = {
  [Role.LIBERAL]: "Liberál",
  [Role.FASCIST]: "Fašista",
  [Role.HITLER]: "Hitler",
};

export const POLICY_NAMES: Record<PolicyType, string> = {
  [PolicyType.LIBERAL]: "Liberální zákon",
  [PolicyType.FASCIST]: "Fašistický zákon",
};

/** Chooses the Czech plural form for a number. */
export const plural = (n: number, one: string, few: string, many: string) =>
  n === 1 ? one : n >= 2 && n <= 4 ? few : many;
