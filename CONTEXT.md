---
context: flechettes
---

# Glossary

## Segment
A numbered area on the dartboard: numbers 1–20 plus the Bull. A segment is composed of 2 or 3 **Sections** (e.g., segment 20 → `S20`, `D20`, `T20`; Bull → `SB`, `DB`).

## Section
A specific scoreable zone on the dartboard. Composed of:
- `id: SectionId` — the canonical identifier
- `color: Colors` — display color
- `score: number` — point value

Defined as the `Section` type in `app/core/types/board.ts`. The lookup record of all sections is `Sections` in `app/core/sections.ts`.

## SectionId
The canonical string identifier for a **Section**: `S1`–`S20`, `D1`–`D20`, `T1`–`T20`, `SB`, `DB`, `OUT`. Defined in `app/core/types/board.ts`.


## GameEvent
The atomic unit of the **EventLog**. All in-game actions are recorded as immutable, ordered events. Two event types exist:

- `ThrowRecorded { playerId, sectionId, coordinates, throwIndex }` — records one dart
- `TurnConfirmed { playerId }` — closes a turn (zero throws = **Pass**)

There is no `TurnStarted` event. The current turn, current player, and turn number are always derived from the event sequence by the engine.

Stored in a single `events` table: `{ id, gameId, type, payload, createdAt }`. Indexes: `gameId`, `type`, `[gameId+type]`.

## EventLog
The append-only sequence of **GameEvents** for a **Game**. Source of truth for all game state and statistics. Mutable only via **Undo** (deletion of the last event).

## Projection
A view derived by reducing the **EventLog**. Never stored — always recomputed from events. Two projection families exist:

- **GameState** — current player, scores, `canRecordThrow`, `canConfirm`, `isFinished`.
- **PlayerStats** — per-player statistics. Always computed on demand from the **EventLog** (and the `games` rows) — never stored, not even as totals. See ADR 0004. Two parts:
  - **Live stats** (`computeLiveStats(game, events)`): per-player stats for one game, computed from **confirmed turns only** — the open current turn is excluded. Dispatches by `game.mode`. Metrics: 3-dart average / checkout attempts and conversions / best finish (DoubleOut); targets closed, hits, turns (Cricket); rounds hit, hits, max/min attainable score (HalveIt).
  - **Global stats**: pure functions over finished games, e.g. `computePlayerSummaries(games)` (`app/core/stats/summary.ts`: games played / won per player). Cross-game aggregates of live stats are computed the same way: fold `computeLiveStats` over the events of each finished game. Ratios (win rate, 3-dart average, checkout %…) are derived at read time from raw totals; the weighted 3-dart average is `(totalScoreThrown / totalDartsThrown) × 3`.

Per-game projections are called from a Dexie `liveQuery` subscription in the per-mode composables (`useDoubleOutGame`, `useCricketGame`, `useHalveItGame`) — the EventLog is fetched once and passed to both `computeGameState` and `computeLiveStats`.

## Command
An operation that validates against the current **GameState** and, if valid, appends a **GameEvent** to the **EventLog**. Commands never mutate state directly. Each command receives a `gameId` and fetches the game + events itself inside a Dexie transaction — the caller does not pass pre-computed state. Commands return `void`; reactivity is handled by the Dexie `liveQuery` subscription in the composable.

`confirmTurnCommand` and `undoCommand` keep `Game.winnerId` in sync: after changing the EventLog they recompute the **GameState** and write its `winnerId` on the `Game` row (in the same transaction). That is the only state besides the events themselves that is persisted; nothing is aggregated or cached.

## Turn
A player's allocation of up to 3 darts in one round, regardless of game mode. Identified by a global `turnNumber` (not per-player) that increments monotonically across all players. The round number is derived: `Math.ceil(turnNumber / playerCount)`.

A Turn is a derived concept — there is no Turn row in the database. Its state is always inferred from the **EventLog**:
- **open** — the current active turn; it has received zero or more `ThrowRecorded` events with no subsequent `TurnConfirmed`
- **confirmed** — a `TurnConfirmed` event exists for this turn

Turn #1 begins implicitly when the **Game** row is created — there is no `TurnStarted` event. All turn boundaries are derived by the engine by counting `TurnConfirmed` events.

## DartThrow
One dart thrown at the board, recorded as a `ThrowRecorded` **GameEvent**. Carries: `playerId`, `sectionId`, `coordinates`, `throwIndex` (1–2–3 within the turn). No `turnId` — the turn is derived from the event sequence.


## Game
A match between one or more **Players** under a specific **GameMode**. Stores mode-specific configuration as a `config` JSON blob. Game state (scores, current player, winner) is never stored — it is always derived from the game's **EventLog** by the appropriate engine.

Only the winner (`winnerId`) is persisted (it is derived from the EventLog and re-synced by commands). Games migrated from the v1/v2 localStorage app carry a `legacyKey` (the old localStorage key) so migration is idempotent. Final ranking (2nd, 3rd…) is computed on demand from the **EventLog** when viewing a finished game — never stored.

## GameMode
One of: `"501"`, `"301"`, `"cricket"`, `"halve_it"`. A training mode is planned but not yet defined — it will likely use `ThrowRecorded` events without `TurnConfirmed`, making `turnNumber` irrelevant.

## Config (per GameMode)
Mode-specific parameters stored on the **Game** at creation time:
- **DoubleOut** (`"501"` / `"301"`): `startingScore: 501 | 301`, `doubleOut: boolean`
- **Cricket** (`"cricket"` = "first to close"): `targets: { name: string; sectionIds: SectionId[] }[]` — set of targets to close. The array order is display-only (scoreboard ordering); it has no effect on game logic. Win condition: first player to close all targets wins, regardless of score. A future "cricket with score" variant will be a distinct `GameMode` with its own name — not a config flag on `"cricket"`.
- **HalveIt**: `targetSequence: { name: string; sectionIds: SectionId[] }[]` — ordered sequence of round targets. Currently a fixed standard sequence, but stored in `config` to support future customization (presets, random, custom) without schema changes.

## Player
A named participant. Exists independently of any **Game**. Games reference players by `playerIds: number[]`; the array order defines the turn rotation.

Players are never deleted: they are **archived** (`archivedAt`), which hides them from the choice of players for a new game while past games keep resolving their name. Creating a player whose name matches an archived one restores it instead of creating a duplicate. `games.playerIds` has a multi-entry index (`db.games.where("playerIds").equals(playerId)`) to find the games of a player.

## GameState
The **Projection** of the current state of a **Game**. Always derived from the **EventLog** by the appropriate engine, never stored. Exposes two action-gate flags consumed by **Commands**:

- **`canRecordThrow`** — false if the game is finished, the current turn is confirmed, or a bust has occurred.
- **`canConfirm`** — false if the game is finished or the current turn is already confirmed. The number of recorded throws is NOT a condition; a turn with zero throws may be confirmed (a **Pass**).

Commands check these flags and nothing else — all mode-specific logic stays in the engine.

## Pass
A confirmed **Turn** with zero **DartThrows**. Semantically valid in all game modes:
- In **Double Out**: does not trigger a bust, even if the remaining score is 1. A bust is a penalty for a throw, not for absence of throws.
- In **HalveIt**: treated identically to a turn where all throws miss the round target — the halvage applies regardless.

## Undo
Reverts the last atomic game action by deleting the last **GameEvent** in the **EventLog** for the current game. Behaviour is uniform across all game modes: one event deleted, the **Projection** recomputes, and the UI reflects the previous state. No case analysis needed — the event type determines what is undone implicitly.

If the **EventLog** is empty (turn 1, no throws yet), `undoCommand` is a no-op.

## Legacy migration
The v1/v2 app stored one localStorage key per game (`double-out-<ts>`, `cricket-<ts>`, `halve-it-<ts>`) holding a list of turns of throws. `app/core/migration/legacy.ts` converts such a game into a **Game** plus an **EventLog** (pure, no I/O); `app/core/migration/run.ts` writes the result to IndexedDB from the settings dialog. Every turn is confirmed except the last one, which is confirmed only if the game was finished. Players are matched by name. The localStorage data is never modified.
