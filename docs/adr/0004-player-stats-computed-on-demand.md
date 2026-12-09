# ADR 0004 — Player stats are computed on demand from the event log

**Status:** Accepted (supersedes ADR 0003)

## Decision

No statistics are stored. The `player_stats` table (running aggregate, ADR 0003) is removed (Dexie `version(2)`, `player_stats: null`). The only persisted data is `players`, `games` and `events`; every statistic is a pure function of those:

- per game: `computeLiveStats(game, events)`
- across games: functions such as `computePlayerSummaries(games)` that fold over finished games (and, for detailed stats, over their events)

## Context

ADR 0003 materialized one aggregate row per `(playerId, gameMode)`, updated when a game finished. That created two sources of truth. Keeping them aligned needed extra code in `confirmTurn`, `undo` and game deletion, and it was already wrong in places: the subtract logic reset `bestFinish*` to `null` instead of recomputing the real best, and deleting a finished game left its stats counted.

## Consequences

- **One source of truth**: the raw events (every throw with its section and coordinates). Adding, changing or removing a statistic is a code change only, with no IndexedDB migration or backfill.
- Undo and deletion need no stats bookkeeping.
- **Cost**: a statistics view reads all finished games and their events. For a personal app (hundreds of games, tens of events each) this is cheap. If it ever becomes slow, add a cache that is derived from the events and can be rebuilt at any time, never a second source of truth.
- Averages stay weighted: `(totalScoreThrown / totalDartsThrown) × 3`, computed from raw totals at read time.
