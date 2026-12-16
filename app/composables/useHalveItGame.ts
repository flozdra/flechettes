import * as engine from "~/core/engine/halve-it";
import type { HalveItGame, SectionId } from "~/core/types";

export function useHalveItGame(game: HalveItGame) {
  const session = useGameSession(game, engine);
  const { state } = session;

  const isCurrentTurnOver = computed(
    () => !!state.value && !state.value.canRecordThrow && !state.value.isFinished,
  );

  const currentTarget = computed(() =>
    state.value
      ? game.config.targetSequence[state.value.currentRoundIndex]
      : undefined,
  );
  const currentRoundName = computed<string>(() => currentTarget.value?.name ?? "");
  const roundHighlights = computed<SectionId[]>(
    () => currentTarget.value?.sectionIds ?? [],
  );

  return { ...session, isCurrentTurnOver, currentRoundName, roundHighlights };
}
