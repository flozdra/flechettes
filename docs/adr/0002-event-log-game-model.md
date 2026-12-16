# ADR 0002 — Game actions are stored as an event log, not as mutable Turn/DartThrow rows

**Status:** Accepted

## Decision

Replace the `turns` and `throws` tables with a single `events` table containing two immutable event types:

- `ThrowRecorded { playerId, sectionId, coordinates, throwIndex }`
- `TurnConfirmed { playerId }`

The `games` and `players` tables are unchanged. All game state and statistics are derived by reducing the event log — nothing is stored except the raw events and the final `winnerId` on the `Game` row.

## Context

The previous architecture stored `Turn` and `DartThrow` as mutable DB entities. Commands would write to these tables and the engine would recompute state from them. This worked, but had three friction points:

1. **Undo required case analysis** — three distinct cases depending on whether the current turn was confirmed, had throws, or was empty (ADR 0001).
2. **Statistics required joins** — per-player stats meant joining `throws → turns → games`.
3. **Turn creation was coupled to confirmation** — `confirmTurnCommand` both confirmed the current turn and created the next one, which complicated Undo.

## Consequences

**Why we chose the event log:**

- **Undo collapses to one operation**: delete the last event in the log for this game. No case analysis — the event type determines what was undone implicitly.
- **Statistics are natural projections**: `ThrowRecorded` events carry `playerId` directly. Per-game stats = filter by `gameId`, global stats = filter by `playerId`. The `[gameId+type]` index makes both cheap.
- **Turn boundaries are derived, not stored**: there is no `TurnStarted` event. The current turn, turn number, and current player are computed by counting `TurnConfirmed` events. This eliminates the atomicity problem where `confirmTurnCommand` would have needed to emit two events (`TurnConfirmed` + `TurnStarted`) that Undo would then need to delete as a pair.

**Two projection families, strictly separated:**

- `computeGameState(game, events)` — game logic engine, mode-specific, exposes `canRecordThrow` / `canConfirm` / `isFinished`. Knows nothing about statistics.
- `computeLiveStats(game, events)` — analytics engine, mode-aware but separate from game logic. Returns common stats (darts thrown, turns played) + mode-specific stats (avg score per turn for DoubleOut; segments closed for Cricket; targets hit for HalveIt).

Both are called from the same Dexie `liveQuery` subscription in the per-mode composables (`useDoubleOutGame`, `useCricketGame`, `useHalveItGame`).

**Commands keep `winnerId` in sync**: `confirmTurnCommand` and `undoCommand` recompute the state after changing the log and write `winnerId` on the `Game` row in the same transaction. There is no separate `GameFinished` event, and (see ADR 0004) no stored statistics.

**Commands are self-sufficient**: each command receives a `gameId` plus its action-specific payload, fetches the game and events itself inside a Dexie `"rw"` transaction, validates against the recomputed `GameState`, then appends its event. Commands return `void`. Reactivity flows entirely through the `liveQuery` subscription in the per-mode composables: when the transaction commits, Dexie re-fires the subscription and the composable recomputes both projection families from the fresh event log. The composable manages loading and error state around the `await` — nothing else flows back from a command to its caller.

**`throwIndex` is stored in the event payload** even though it is derivable (count of `ThrowRecorded` since the last `TurnConfirmed`). The dartboard visualisation reads it directly; deriving it in every projection would be repetitive.
