import Dexie, { type EntityTable } from "dexie";
import type { Game, GameEvent, Player } from "~/core/types";

class AppDatabase extends Dexie {
  players!: EntityTable<Player, "id">;
  games!: EntityTable<Game, "id">;
  events!: EntityTable<GameEvent, "id">;

  constructor() {
    super("flechettes");
    // No statistics table: stats are computed from games + events.
    // Only indexes that are queried: add one when a query needs it.
    this.version(1).stores({
      players: "++id, name, createdAt",
      games: "++id, createdAt",
      events: "++id, gameId",
    });
  }
}

export const db = new AppDatabase();
