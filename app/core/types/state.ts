import type { SectionId, ThrowCoordinates } from "./board";

// Game state computed by the engines from the event log. Never stored.
// Statistics are derived from this state (see stats.ts), never from the events.

export type ThrowInTurn = {
  sectionId: SectionId;
  coordinates?: ThrowCoordinates;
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

export type DoubleOutTurnHistoryEntry = TurnHistoryEntry & {
  /** Player's score when the turn started. */
  scoreBefore: number;
  /** Player's score once the turn is confirmed (= scoreBefore on a bust). */
  scoreAfter: number;
};

export type DoubleOutGameState = Omit<BaseGameState, "turnHistory"> & {
  scores: Map<number, number>;
  isBust: boolean;
  turnHistory: DoubleOutTurnHistoryEntry[];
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

export type CricketTurnHistoryEntry = TurnHistoryEntry & {
  /** Throws that counted: they landed on a target the player had not closed yet. */
  effectiveHits: number;
  /** Targets this turn brought to 3 hits. */
  targetsClosed: number;
};

export type CricketGameState = Omit<BaseGameState, "turnHistory"> & {
  hits: Map<number, number[]>;
  turnHistory: CricketTurnHistoryEntry[];
};
