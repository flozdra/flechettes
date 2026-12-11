// Per-game statistics computed by the engines from the event log. Never stored.

export type DoubleOutGameStats = {
  totalDartsThrown: number;
  totalTurnsPlayed: number;
  totalScoreThrown: number;
  totalCheckoutAttempts: number;
  totalCheckoutsConverted: number;
  bestFinishDouble: number | null;
  bestFinishAny: number | null;
};

export type HalveItGameStats = {
  totalDartsThrown: number;
  totalRoundsPlayed: number;
  totalRoundsHit: number;
  totalHits: number;
  maxPossibleScore: number;
  minPossibleScore: number;
};

export type CricketGameStats = {
  totalTargetsClosed: number;
  totalHits: number;
  totalTurnsPlayed: number;
};
