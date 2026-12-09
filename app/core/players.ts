import { db } from "~/core/db";
import type { Player } from "~/core/types";

/**
 * Return the id of the player with this name, creating it if needed.
 * An archived player with the same name is restored instead of duplicated.
 */
export async function findOrCreatePlayer(name: string): Promise<number> {
  return db.transaction("rw", db.players, async () => {
    const existing = await db.players.where("name").equals(name).first();
    if (existing) {
      if (existing.archivedAt) {
        await db.players.update(existing.id, { archivedAt: undefined });
      }
      return existing.id;
    }
    return db.players.add({ name, createdAt: new Date() } as Omit<Player, "id">);
  });
}

/** Hide a player from new games. Their past games keep resolving the name. */
export async function archivePlayer(id: number): Promise<void> {
  await db.players.update(id, { archivedAt: new Date() });
}

export async function restorePlayer(id: number): Promise<void> {
  await db.players.update(id, { archivedAt: undefined });
}
