import type { SectionId, ThrowCoordinates } from "./board";

// Game state computed by the engines from the event log. Never stored.

export type ThrowInTurn = {
  sectionId: SectionId;
  coordinates: ThrowCoordinates;
  throwIndex: 1 | 2 | 3;
};

export type TurnHistoryEntry = {
  playerId: number;
  throws: ThrowInTurn[];
  isBust: boolean;
};

export type BaseGameState = {
  currentPlayerId: number;
  canRecordThrow: boolean;
  canConfirm: boolean;
  isFinished: boolean;
  winnerId: number | null;
  ranking: number[];
  currentTurn: {
    playerId: number;
    roundNumber: number;
    throws: ThrowInTurn[];
  };
  turnHistory: TurnHistoryEntry[];
};

export type DoubleOutGameState = BaseGameState & {
  scores: Map<number, number>;
  isBust: boolean;
};

export type HalveItTurnHistoryEntry = {
  playerId: number;
  throws: ThrowInTurn[];
  isBust: false;
  isHalved: boolean;
  roundIndex: number;
};

export type HalveItGameState = Omit<BaseGameState, "turnHistory"> & {
  scores: Map<number, number>;
  currentRoundIndex: number;
  turnHistory: HalveItTurnHistoryEntry[];
};

export type CricketGameState = BaseGameState & {
  hits: Map<number, number[]>;
};
