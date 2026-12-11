import { liveQuery } from "dexie";
import { db } from "~/core/db";
import { computeGameState, computeLiveStats } from "~/core/engine";
import { recordThrowCommand } from "~/core/commands/record-throw";
import { confirmTurnCommand } from "~/core/commands/confirm-turn";
import { undoCommand } from "~/core/commands/undo";
import type {
  DoubleOutGame,
  DoubleOutGameState,
  DoubleOutGameStats,
  Section,
  ThrowInTurn,
  ThrowCoordinates,
} from "~/core/types";

export function useDoubleOutGame(game: DoubleOutGame) {
  const gameId = game.id;
  const state = ref<DoubleOutGameState | null>(null);
  const liveStats = ref<Map<number, DoubleOutGameStats>>(new Map());
  const loading = ref(true);

  // The game itself never changes (players and config are fixed), so only
  // its events need to be observed.
  const subscription = liveQuery(() =>
    db.events.where({ gameId }).sortBy("id"),
  ).subscribe({
    next(events) {
      state.value = computeGameState(game, events) as DoubleOutGameState;
      liveStats.value = computeLiveStats(game, events) as Map<
        number,
        DoubleOutGameStats
      >;
      loading.value = false;
    },
  });

  onUnmounted(() => subscription.unsubscribe());

  const currentThrows = computed<ThrowInTurn[]>(
    () => state.value?.currentTurn.throws ?? [],
  );

  const isCurrentTurnOver = computed<boolean>(() => {
    if (!state.value) return false;
    return (
      !state.value.canRecordThrow &&
      !state.value.isBust &&
      !state.value.isFinished
    );
  });

  const canUndo = computed<boolean>(() => {
    if (!state.value) return false;
    return (
      state.value.currentTurn.throws.length > 0 ||
      state.value.turnHistory.length > 0
    );
  });

  const throwStack = computed<ThrowInTurn[][]>(
    () => state.value?.turnHistory.map((turn) => turn.throws) ?? [],
  );

  async function recordThrow(
    section: Section,
    coordinates: ThrowCoordinates,
  ): Promise<void> {
    await recordThrowCommand(gameId, section.id, coordinates);
  }

  async function confirmTurn(): Promise<void> {
    await confirmTurnCommand(gameId);
  }

  async function undo(): Promise<void> {
    await undoCommand(gameId);
  }

  function revenge(): void {
    // TODO: créer une revanche avec les mêmes joueurs
  }

  return {
    loading,
    state,
    liveStats,
    currentThrows,
    isCurrentTurnOver,
    canUndo,
    throwStack,
    recordThrow,
    confirmTurn,
    undo,
    revenge,
  };
}
