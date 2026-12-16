import type { SectionId, ThrowCoordinates } from "./board";

// Persisted data (IndexedDB): players, games and the event log.

export type Player = {
  id: number;
  name: string;
  createdAt: Date;
  /** Set when the player is archived: hidden from new games, kept for past ones. */
  archivedAt?: Date;
};

type CommonGame = {
  id: number;
  playerIds: number[];
  /**
   * Denormalized cache of the engine's `state.winnerId`, kept in sync by the
   * confirm-turn and undo commands. It exists so lists (history, stats) don't
   * replay every game. It can be stale on a game object held by a game screen:
   * there, always read `state.winnerId`.
   */
  winnerId: number | null;
  createdAt: Date;
  /** localStorage key of the v1/v2 app this game was migrated from. */
  legacyKey?: string;
};

export type DoubleOutGame = CommonGame & {
  mode: "doubleOut";
  config: {
    startingScore: number;
    doubleOut: boolean;
  };
};

export type CricketGame = CommonGame & {
  mode: "cricket";
  config: {
    targets: { name: string; sectionIds: SectionId[] }[];
  };
};

export type HalveItGame = CommonGame & {
  mode: "halveIt";
  config: {
    targetSequence: { name: string; sectionIds: SectionId[] }[];
  };
};

export type Game = DoubleOutGame | CricketGame | HalveItGame;

type CommonEvent = {
  id: number;
  gameId: number;
  createdAt: Date;
};

export type ThrowRecordedEvent = CommonEvent & {
  type: "throwRecorded";
  payload: {
    sectionId: SectionId;
    /** Where the dart landed. Absent when entered from the button grid. */
    coordinates?: ThrowCoordinates;
  };
};

export type TurnConfirmedEvent = CommonEvent & {
  type: "turnConfirmed";
  /** Always absent. Declared so both event kinds share the key (Dexie's insert type is not distributive). */
  payload?: undefined;
};

export type GameEvent = ThrowRecordedEvent | TurnConfirmedEvent;
