// prettier-ignore
export type SegmentNumbers = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20

export type SectionId =
  | "OUT"
  | `S${SegmentNumbers}`
  | `D${SegmentNumbers}`
  | `T${SegmentNumbers}`
  | "SB"
  | "DB";

export type ThrowCoordinates = { x: number; y: number };

export enum Colors {
  Beige = "#fae0b7",
  Black = "#121415", // --color-woodsmoke-900
  Gray = "#a0a7ab", // --color-woodsmoke-400
  Green = "#15951f", // --color-green-600
  Red = "#fd201d", // --color-red-600
}

export type Section = {
  id: SectionId;
  color: Colors;
  score: number;
};

export type Sections = Record<SectionId, Section>;

/*
|--------------------------------------------------------------------------
| Players
|--------------------------------------------------------------------------
*/

export type Player = {
  id: number;
  name: string;
  createdAt: Date;
  /** Set when the player is archived: hidden from new games, kept for past ones. */
  archivedAt?: Date;
};

/*
|--------------------------------------------------------------------------
| Games
|--------------------------------------------------------------------------
*/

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

/*
|--------------------------------------------------------------------------
| Events
|--------------------------------------------------------------------------
*/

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

/*
|--------------------------------------------------------------------------
| Engine projections
|--------------------------------------------------------------------------
*/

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

export type DoubleOutGameStats = {
  totalDartsThrown: number;
  totalTurnsPlayed: number;
  totalScoreThrown: number;
  totalCheckoutAttempts: number;
  totalCheckoutsConverted: number;
  bestFinishDouble: number | null;
  bestFinishAny: number | null;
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

export type HalveItGameStats = {
  totalDartsThrown: number;
  totalRoundsPlayed: number;
  totalRoundsHit: number;
  totalHits: number;
  maxPossibleScore: number;
  minPossibleScore: number;
};

export type CricketGameState = BaseGameState & {
  hits: Map<number, number[]>;
};

export type CricketGameStats = {
  totalTargetsClosed: number;
  totalHits: number;
  totalTurnsPlayed: number;
};
