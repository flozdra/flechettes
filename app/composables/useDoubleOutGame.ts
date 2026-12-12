import * as engine from "~/core/engine/double-out";
import type { DoubleOutGame } from "~/core/types";

export function useDoubleOutGame(game: DoubleOutGame) {
  const session = useGameSession(game, engine);
  const { state } = session;

  // A bust ends the turn too, but the screen shows it differently.
  const isCurrentTurnOver = computed(
    () =>
      !!state.value &&
      !state.value.canRecordThrow &&
      !state.value.isBust &&
      !state.value.isFinished,
  );

  return { ...session, isCurrentTurnOver };
}
