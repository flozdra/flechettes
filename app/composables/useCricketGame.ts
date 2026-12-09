import { liveQuery } from "dexie";
import { db } from "~/core/db";
import { computeGameState, computeLiveStats } from "~/core/engine";
import { Sections, type DartThrowRecord } from "~/core/sections";
import { recordThrowCommand } from "~/core/commands/record-throw";
import { confirmTurnCommand } from "~/core/commands/confirm-turn";
import { undoCommand } from "~/core/commands/undo";
import type {
  CricketGame,
  CricketGameState,
  CricketGameStats,
  Section,
  SectionId,
  ThrowCoordinates,
} from "~/core/types";

// prettier-ignore
const CricketNumbersList = ["15", "16", "17", "18", "19", "20", "bull"] as const;
type CricketNumbers = (typeof CricketNumbersList)[number];
export type CricketTable = Record<CricketNumbers, number>;

export function getAchievedThrows(table: CricketTable): number {
  return CricketNumbersList.reduce(
    (acc, key) => acc + Math.min(table[key], 3),
    0,
  );
}

function buildCricketTable(
  targets: CricketGame["config"]["targets"],
  hits: number[],
): CricketTable {
  const table: CricketTable = {
    "15": 0,
    "16": 0,
    "17": 0,
    "18": 0,
    "19": 0,
    "20": 0,
    bull: 0,
  };
  targets.forEach((target, i) => {
    const key = target.name as CricketNumbers;
    if (key in table) {
      table[key] = hits[i] ?? 0;
    }
  });
  return table;
}

export function useCricketGame(gameId: number) {
  const game = ref<CricketGame | null>(null);
  const state = ref<CricketGameState | null>(null);
  const liveStats = ref<Map<number, CricketGameStats>>(new Map());
  const loading = ref(true);

  const subscription = liveQuery(async () => {
    const g = await db.games.get(gameId);
    if (!g || g.mode !== "cricket") return null;
    const events = await db.events.where({ gameId }).sortBy("id");
    return { game: g as CricketGame, events };
  }).subscribe({
    next(value) {
      if (!value) {
        game.value = null;
        state.value = null;
        liveStats.value = new Map();
      } else {
        game.value = value.game;
        state.value = computeGameState(value.game, value.events) as CricketGameState;
        liveStats.value = computeLiveStats(value.game, value.events) as Map<number, CricketGameStats>;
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

  const playerTables = computed<Map<number, CricketTable>>(() => {
    if (!game.value || !state.value) return new Map();
    const result = new Map<number, CricketTable>();
    for (const [playerId, hits] of state.value.hits) {
      result.set(playerId, buildCricketTable(game.value.config.targets, hits));
    }
    return result;
  });

  const highlights = computed<SectionId[]>(() => {
    if (!game.value || !state.value) return [];
    const currentHits = state.value.hits.get(state.value.currentPlayerId) ?? [];
    return game.value.config.targets
      .filter((_, i) => (currentHits[i] ?? 0) < 3)
      .flatMap((t) => t.sectionIds);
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
    playerTables,
    highlights,
    throwStack,
    recordThrow,
    confirmTurn,
    undo,
    revenge,
  };
}
