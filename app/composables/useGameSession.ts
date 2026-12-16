import { liveQuery } from "dexie";
import type { ShallowRef } from "vue";
import { db } from "~/core/db";
import type {
  BaseGameState,
  GameEvent,
  Section,
  ThrowCoordinates,
  ThrowInTurn,
} from "~/core/types";
import { recordThrowCommand } from "~/core/commands/record-throw";
import { confirmTurnCommand } from "~/core/commands/confirm-turn";
import { undoCommand } from "~/core/commands/undo";

/** The part of a mode's engine the session needs. */
type Engine<Game, State extends BaseGameState, Stats> = {
  computeGameState(game: Game, events: GameEvent[]): State;
  computeLiveStats(game: Game, state: State): Stats;
};

/**
 * What every game mode shares: follow the game's event log, expose the state
 * and stats the engine derives from it, and wrap the commands.
 * Mode composables build on it and add their own view data.
 */
export function useGameSession<
  Game extends { id: number },
  State extends BaseGameState,
  Stats extends Map<number, unknown>,
>(game: Game, engine: Engine<Game, State, Stats>) {
  const gameId = game.id;
  const state: ShallowRef<State | null> = shallowRef(null);
  const loading = ref(true);

  // The game itself never changes (players and config are fixed), so only
  // its events need to be observed.
  const subscription = liveQuery(() =>
    db.events.where({ gameId }).sortBy("id"),
  ).subscribe({
    next(events) {
      state.value = engine.computeGameState(game, events);
      loading.value = false;
    },
  });
  onUnmounted(() => subscription.unsubscribe());

  const liveStats = computed(() =>
    state.value
      ? engine.computeLiveStats(game, state.value)
      : (new Map() as Stats),
  );

  const currentThrows = computed<ThrowInTurn[]>(
    () => state.value?.currentTurn.throws ?? [],
  );
  const throwStack = computed<ThrowInTurn[][]>(
    () => state.value?.turnHistory.map((turn) => turn.throws) ?? [],
  );
  const canUndo = computed(
    () => currentThrows.value.length > 0 || throwStack.value.length > 0,
  );

  const recordThrow = (section: Section, coordinates?: ThrowCoordinates) =>
    recordThrowCommand(gameId, section.id, coordinates);
  const confirmTurn = () => confirmTurnCommand(gameId);
  const undo = () => undoCommand(gameId);

  function revenge(): void {
    // TODO: créer une revanche avec les mêmes joueurs
  }

  return {
    loading,
    state,
    liveStats,
    currentThrows,
    throwStack,
    canUndo,
    recordThrow,
    confirmTurn,
    undo,
    revenge,
  };
}
