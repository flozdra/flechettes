import { liveQuery } from "dexie";
import { db } from "~/core/db";
import { computeGameState, computeLiveStats } from "~/core/engine";
import { Sections, type DartThrowRecord } from "~/core/sections";
import { recordThrowCommand } from "~/core/commands/record-throw";
import { confirmTurnCommand } from "~/core/commands/confirm-turn";
import { undoCommand } from "~/core/commands/undo";
import type {
  HalveItGame,
  HalveItGameState,
  HalveItGameStats,
  Section,
  SectionId,
  ThrowCoordinates,
} from "~/core/types";

export function useHalveItGame(gameId: number) {
  const game = ref<HalveItGame | null>(null);
  const state = ref<HalveItGameState | null>(null);
  const liveStats = ref<Map<number, HalveItGameStats>>(new Map());
  const loading = ref(true);

  const subscription = liveQuery(async () => {
    const g = await db.games.get(gameId);
    if (!g || g.mode !== "halve_it") return null;
    const events = await db.events.where({ gameId }).sortBy("id");
    return { game: g as HalveItGame, events };
  }).subscribe({
    next(value) {
      if (!value) {
        game.value = null;
        state.value = null;
        liveStats.value = new Map();
      } else {
        game.value = value.game;
        state.value = computeGameState(value.game, value.events) as HalveItGameState;
        liveStats.value = computeLiveStats(value.game, value.events) as Map<number, HalveItGameStats>;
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
    return !state.value.canRecordThrow && !state.value.isFinished;
  });

  const canUndo = computed<boolean>(() => {
    if (!state.value) return false;
    return (
      state.value.currentTurn.throws.length > 0 ||
      state.value.turnHistory.length > 0
    );
  });

  const currentRoundName = computed<string>(() => {
    if (!game.value || !state.value) return "";
    return (
      game.value.config.targetSequence[state.value.currentRoundIndex]?.name ??
      ""
    );
  });

  const roundHighlights = computed<SectionId[]>(() => {
    if (!game.value || !state.value) return [];
    return (
      game.value.config.targetSequence[state.value.currentRoundIndex]
        ?.sectionIds ?? []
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
    currentRoundName,
    roundHighlights,
    throwStack,
    recordThrow,
    confirmTurn,
    undo,
    revenge,
  };
}
