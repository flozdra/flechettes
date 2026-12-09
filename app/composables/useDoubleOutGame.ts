import { liveQuery } from "dexie";
import { db } from "~/core/db";
import { computeGameState, computeLiveStats } from "~/core/engine";
import { Sections, type DartThrowRecord } from "~/core/sections";
import { recordThrowCommand } from "~/core/commands/record-throw";
import { confirmTurnCommand } from "~/core/commands/confirm-turn";
import { undoCommand } from "~/core/commands/undo";
import type {
  DoubleOutGame,
  DoubleOutGameState,
  DoubleOutGameStats,
  Section,
  ThrowCoordinates,
} from "~/core/types";

export function useDoubleOutGame(gameId: number) {
  const game = ref<DoubleOutGame | null>(null);
  const state = ref<DoubleOutGameState | null>(null);
  const liveStats = ref<Map<number, DoubleOutGameStats>>(new Map());
  const loading = ref(true);

  const subscription = liveQuery(async () => {
    const g = await db.games.get(gameId);
    if (!g || (g.mode !== "501" && g.mode !== "301")) return null;
    const events = await db.events.where({ gameId }).sortBy("id");
    return { game: g as DoubleOutGame, events };
  }).subscribe({
    next(value) {
      if (!value) {
        game.value = null;
        state.value = null;
      } else {
        game.value = value.game;
        state.value = computeGameState(
          value.game,
          value.events,
        ) as DoubleOutGameState;
        liveStats.value = computeLiveStats(
          value.game,
          value.events,
        ) as Map<number, DoubleOutGameStats>;
      }
      loading.value = false;
    },
  });

  onUnmounted(() => subscription.unsubscribe());

  const currentThrows = computed<DartThrowRecord[]>(() => {
    if (!state.value) return [];
    return state.value.currentTurn.throws.map((t) => ({
      id: t.throwIndex,
      dartThrow: Sections[t.sectionId],
      coordinates: t.coordinates,
    }));
  });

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

  const throwStack = computed<DartThrowRecord[][]>(() => {
    if (!state.value) return [];
    return state.value.turnHistory.map((turn) =>
      turn.throws.map((t) => ({
        id: t.throwIndex,
        dartThrow: Sections[t.sectionId],
        coordinates: t.coordinates,
      })),
    );
  });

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
    game,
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
