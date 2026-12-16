> **Obsolète (historique).** Ce PRD décrit un modèle intermédiaire (tables `turns` / `throws`, stats stockées, pas de tests). Le modèle retenu est l'event log ([ADR 0002](docs/adr/0002-event-log-game-model.md)) et les stats sont calculées à la demande ([ADR 0004](docs/adr/0004-player-stats-computed-on-demand.md)). La référence est `CONTEXT.md` et `docs/adr/`.

# PRD — IndexedDB data layer: clean architecture & finalized schema

## Problem Statement

The app currently has a partially migrated data layer on the `refactor/move-to-indexed-db` branch. Several commands are incomplete (`recordThrowCommand` has an unfinished assignment), the Dexie schema has unnecessary indexes, legacy types coexist with the new domain types, and the Vue bridge (`useGame`) references functions that don't exist yet. The migration needs to be completed with a coherent, well-defined architecture before any new game mode or statistics feature can be built on top of it.

## Solution

Complete the IndexedDB migration by:
1. Applying the finalized Dexie schema
2. Cleaning up legacy types
3. Finishing and stabilising the three commands and the game state query
4. Wiring the Vue composable to all commands
5. Ensuring the domain vocabulary in `CONTEXT.md` and `docs/adr/` is respected throughout

## User Stories

1. As a player, I want my game data to persist across browser sessions so that I can resume a game I started earlier.
2. As a player, I want to record each dart throw on the dartboard so that my score is tracked in real time.
3. As a player, I want to record up to 3 throws per turn so that the game follows standard dart rules.
4. As a player, I want to confirm my turn when I am satisfied with my throws so that the next player can take their turn.
5. As a player, I want to pass my turn with zero throws so that I am not forced to enter individual misses one by one.
6. As a player, I want to undo my last action so that I can correct a recording mistake.
7. As a player, I want undo to work regardless of whether my turn is confirmed or open so that I always have a way back.
8. As a player starting a Double Out game, I want undo never to trigger a bust when I pass so that a missed-dart pass is not penalised.
9. As a player, I want the game to detect automatically when I have won so that I don't have to declare it manually.
10. As a player, I want to see who won a finished game in my game history so that I can review past results.
11. As a player, I want the game list sorted by creation date so that the most recent game is always at the top.
12. As a player, I want to view a finished game and see the final ranking so that I can review how each player performed.
13. As a future player, I want my throws to be stored with their dartboard coordinates so that heatmaps can be generated later.
14. As a future player, I want statistics (average score, section heatmap) per game so that I can track my performance.
15. As a future player, I want cross-game statistics per player so that I can see my long-term progress.
16. As a developer, I want a single canonical domain vocabulary (`CONTEXT.md`) so that I don't need to decode two parallel type systems.
17. As a developer, I want commands that never branch on `game.mode` so that adding a new game mode does not require touching existing commands.
18. As a developer, I want `canRecordThrow` and `canConfirm` to come from the engine so that action-gating logic lives in one place.

## Implementation Decisions

### Dexie schema (v1, replacing current)

```
players: "++id, name, createdAt"
games:   "++id, status, mode, createdAt"
turns:   "++id, gameId, [gameId+turnNumber]"
throws:  "++id, gameId, turnId, playerId, [gameId+playerId]"
```

Removed from the previous schema: `finishedAt` index on games (display-only field), `playerId` / `turnNumber` / `createdAt` indexes on turns (never query criteria), `createdAt` index on throws (never query criterion). All fields remain stored — only the indexes change. Future indexes (e.g. `*playerIds` multi-entry on games for player statistics) can be added in a Dexie `version(2)` migration without touching stored data.

### Turn lifecycle

Turn #1 (player 1, open) is created **eagerly at game creation**, not lazily. All subsequent turns are created by `confirmTurnCommand` immediately after confirming the previous turn. This removes the "create first turn if none exists" guard from `confirmTurnCommand` and eliminates the ambiguity in `recordThrowCommand`.

### Command responsibilities (strictly separated, never call each other)

- **`recordThrowCommand`** — validates `state.canRecordThrow`, writes one `DartThrow` to the current open turn. Derives `throwIndex` from the count of existing throws in the turn. Copies `playerId` from the current turn onto the throw (intentional denormalisation for statistics queries).
- **`confirmTurnCommand`** — validates `state.canConfirm`, marks the current turn as confirmed, creates the next turn for the next player (round-robin on `game.playerIds`), and closes the game (`status: "finished"`, `winnerId`, `finishedAt`) if `state.isFinished`. Zero-throw confirmation ("pass") is valid in all modes.
- **`undoCommand`** — three deterministic cases regardless of game mode: (1) current turn confirmed → unconfirm it; (2) current turn open with throws → delete last throw; (3) current turn open with no throws → delete the empty turn and unconfirm the previous turn.

All three commands run inside a `db.transaction("rw", ...)` to guarantee atomicity.

### Engine contract

Each engine exposes a typed state object. The base shape includes:
- `canRecordThrow: boolean` — false if game finished, turn confirmed, or mode-specific constraint (e.g. bust in Double Out)
- `canConfirm: boolean` — false if game finished or turn already confirmed; **not** gated on throw count
- `isFinished: boolean`
- `winnerId: number | null`

The `computeGameState` dispatcher in `engines/index.ts` routes by `game.mode` and is the **only** place in the codebase that branches on `game.mode`.

### Double Out bust rule for passes

When a turn has zero throws, the engine must **never** mark it as a bust, even if the remaining score is 1. A bust is a penalty for an invalid throw — not for the absence of throws.

### Vue composable (`useGame`)

The composable exposes three actions wired to the three commands: `recordThrow`, `confirmTurn`, `undo`. Each calls the corresponding command and passes the result to `hydrate()`, which replaces all reactive refs atomically. The `revenge` function (restart with same players) is deferred and out of scope here.

### Legacy cleanup

`app/repositories/types.ts` (`DBGame`, `DBTurn`, `DBThrow`, `DBPlayer`) is unused scaffolding from before the migration and must be deleted. `DartThrowId` and the `DartThrow` lookup type in `app/utils/dart.ts` are legacy aliases for `SectionId` and `Section` (defined in `app/types/index.ts`) and must be removed once all call sites are migrated to the canonical types.

### Game mode configs

Stored as a JSON blob on `Game.config`, narrowed by `game.mode`:
- **DoubleOut** (`"501"` / `"301"`): `{ startingScore: 501 | 301, doubleOut: boolean }`
- **Cricket** (`"cricket"` = first-to-close): `{ targets: { name: string; sectionIds: SectionId[] }[] }` — array order is display-only, has no effect on game logic
- **HalveIt** (`"halve_it"`): `{ targetSequence: { name: string; sectionIds: SectionId[] }[] }` — array order is the round sequence; stored in config even though the standard sequence is fixed, to allow future presets/custom sequences without a schema migration

## Testing Decisions

No test suite exists in this project. Validation relies on:
- `pnpm typecheck` — catches type contract violations across commands, engines, repositories, and composables
- `pnpm lint` — enforces code style

A good test for this layer would exercise each command end-to-end against a real (in-memory) Dexie instance and assert on the returned `{ game, turns, throws, state }` payload — not on internal repository calls. The natural seams are the command functions themselves (input → output) and the `gameStateQuery` function (gameId → `{ game, turns, throws, state }`).

## Out of Scope

- Statistics UI and statistics queries (future feature — the schema supports them via `playerId` indexes on throws)
- `*playerIds` multi-entry index on games (can be added in a `db.version(2)` migration when player stats are built)
- Redo (in-memory redo stack can be layered on top of the current undo without schema changes)
- Cricket engine implementation (game mode exists but its engine is not part of this PRD)
- `revenge` / rematch feature in `useGame`
- Auto-confirm UI timer (pure UI layer, no command or engine changes required)
- "Cricket with score" game mode (will be a distinct `GameMode` value, not a config flag on `"cricket"`)

## Further Notes

All domain terms used here are defined in `CONTEXT.md` at the repo root. The decision to keep turn confirmation strictly manual (never auto-triggered by `recordThrowCommand`) is documented in `docs/adr/0001-manual-turn-confirmation.md`.

Winner ranking (2nd, 3rd, …) is intentionally not stored — it is computed on demand by the engine from the full turns and throws of a finished game.
