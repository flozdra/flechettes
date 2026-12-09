# ADR 0003 — PlayerStats are materialized as a running aggregate keyed by (playerId, gameMode)

**Status:** Superseded by [ADR 0004](0004-player-stats-computed-on-demand.md)

## Decision

Global player statistics are materialized as a running aggregate: one row per `(playerId, gameMode)` in a `player_stats` table. The row is upserted by `confirmTurnCommand` at the moment `isFinished === true`, in the same DB transaction as `winnerId`. Only raw totals are stored — never averages or ratios, which are derived at read time.

Stored fields per mode:

- **Common**: `gamesPlayed`, `gamesWon`
- **DoubleOut**: `totalDartsThrown`, `totalTurnsPlayed`, `totalScoreThrown`, `totalCheckoutAttempts`, `totalCheckoutsConverted`, `bestFinishDouble`, `bestFinishAny`
- **Cricket**: `totalTargetsClosed`, `totalDartsThrown`
- **HalveIt**: `totalFinalScore`, `totalMaxPossibleScore`, `totalRoundsHit`, `totalRoundsPlayed`, `totalDartsThrown`

## Context

Three alternatives were evaluated:

1. **Compute on demand** — replay the full EventLog for a player at stats-page load. Zero migration cost for new stats, but O(games) at read time. Unacceptable for a PWA with no server and potentially hundreds of games.
2. **Per-game snapshot** — one row per `(playerId, gameId)`, global stats aggregated by Dexie query. Richer history, but read-time aggregation and a larger table with no payoff until per-game history views exist.
3. **Running aggregate** — one row per `(playerId, gameMode)`, upserted at game end. O(1) reads, minimal storage, history available via event replay if ever needed.

## Consequences

**Why running aggregate:**

- Stats-page reads are O(1) — a single row lookup per player per mode.
- Totals are additive: `confirmTurnCommand` adds the current game's contribution to the running totals without reading past games.
- `computeLiveStats` output is reused directly for the upsert — no second replay at game end.
- Adding a new stat requires a one-time backfill (replay all past games). Acceptable: the event log is the source of truth and replay is already the core operation.

**Why store totals, not averages:**

Averaging per-game averages is not the same as the global average when games have different lengths. The 3-dart average standard in competitive darts is the weighted form: `(totalScoreThrown / totalDartsThrown) × 3`. Storing pre-computed ratios would make this impossible to recompute correctly after a backfill.

**`totalScoreThrown` for non-winners:**

Includes all players, not just winners. For the winner, `scoreThrown = startingScore`. For others, `scoreThrown = startingScore - remainingScore`. Uniform formula: `startingScore - finalRemainingScore`.

**`bestFinishDouble` vs `bestFinishAny`:**

Two separate fields rather than one, because `doubleOut` is a per-game config flag — a player may mix double-out and open-out games under the same `gameMode`. Tracking both captures the distinction without splitting the aggregate row.
