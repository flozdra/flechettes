import { db } from "~/core/db";
import type { Game, GameEvent, Player } from "~/core/types";
import {
  buildLegacyEvents,
  LEGACY_KEY_PREFIXES,
  parseLegacyGame,
  type LegacyGameDraft,
} from "./legacy";

export type MigrationReport = {
  migrated: number;
  alreadyMigrated: number;
  skipped: { key: string; reason: string }[];
};

/** localStorage keys of the v1/v2 app. Never throws. */
export function findLegacyKeys(): string[] {
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && LEGACY_KEY_PREFIXES.some((p) => key.startsWith(p))) {
        keys.push(key);
      }
    }
    return keys.sort();
  } catch {
    return [];
  }
}

/** Legacy keys already present in IndexedDB as migrated games. */
async function migratedLegacyKeys(): Promise<Set<string>> {
  const games = await db.games.filter((g) => g.legacyKey !== undefined).toArray();
  return new Set(games.map((g) => g.legacyKey!));
}

/** How many legacy games are waiting to be migrated. */
export async function countPendingLegacyGames(): Promise<number> {
  const done = await migratedLegacyKeys();
  return findLegacyKeys().filter((key) => !done.has(key)).length;
}

/**
 * Migrate every not-yet-migrated v1/v2 localStorage game into IndexedDB.
 * Idempotent: games already migrated (same legacyKey) are skipped.
 * localStorage is left untouched, so the old data stays available as a backup.
 */
export async function migrateLegacyGames(): Promise<MigrationReport> {
  const report: MigrationReport = {
    migrated: 0,
    alreadyMigrated: 0,
    skipped: [],
  };

  const done = await migratedLegacyKeys();
  const drafts: LegacyGameDraft[] = [];

  for (const key of findLegacyKeys()) {
    if (done.has(key)) {
      report.alreadyMigrated += 1;
      continue;
    }
    const text = localStorage.getItem(key);
    let raw: unknown;
    try {
      raw = JSON.parse(text ?? "null");
    } catch {
      report.skipped.push({ key, reason: "JSON invalide" });
      continue;
    }
    const result = parseLegacyGame(key, raw);
    if (result.ok) {
      drafts.push(result.draft);
    } else {
      report.skipped.push({ key, reason: result.reason });
    }
  }

  if (drafts.length === 0) return report;

  // One transaction: either every game of this run lands, or none does.
  await db.transaction("rw", db.players, db.games, db.events, async () => {
    const playerIdByName = new Map<string, number>(
      (await db.players.toArray()).map((p) => [p.name, p.id]),
    );

    for (const draft of drafts) {
      const playerIds: number[] = [];
      for (const name of draft.playerNames) {
        let id = playerIdByName.get(name);
        if (id === undefined) {
          id = await db.players.add({
            name,
            createdAt: new Date(),
          } as Omit<Player, "id">);
          playerIdByName.set(name, id);
        }
        playerIds.push(id);
      }

      const { events, winnerId } = buildLegacyEvents(draft, playerIds);
      const gameId = await db.games.add({
        mode: draft.mode,
        config: draft.config,
        playerIds,
        winnerId,
        createdAt: draft.createdAt,
        legacyKey: draft.legacyKey,
      } as Omit<Game, "id">);

      await db.events.bulkAdd(
        events.map((event) => ({ ...event, gameId }) as Omit<GameEvent, "id">),
      );
    }
  });

  report.migrated = drafts.length;
  return report;
}
