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
  winnerId: number | null;
  createdAt: Date;
  /** localStorage key of the v1/v2 app this game was migrated from. */
  legacyKey?: string;
};

export type DoubleOutGame = CommonGame & {
  mode: "501" | "301";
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
  mode: "halve_it";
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
  type: "throw_recorded";
  payload: {
    playerId: number;
    sectionId: SectionId;
    coordinates: ThrowCoordinates;
    throwIndex: 1 | 2 | 3;
  };
};

export type TurnConfirmedEvent = CommonEvent & {
  type: "turn_confirmed";
  payload: { playerId: number };
};

export type GameEvent = ThrowRecordedEvent | TurnConfirmedEvent;
