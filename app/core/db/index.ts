import Dexie, { type EntityTable } from "dexie";
import type { Game, GameEvent, Player } from "~/core/types";

class AppDatabase extends Dexie {
  players!: EntityTable<Player, "id">;
  games!: EntityTable<Game, "id">;
  events!: EntityTable<GameEvent, "id">;

  constructor() {
    super("flechettes");
    // No statistics table: stats are computed from games + events.
    // `*playerIds` is a multi-entry index: db.games.where("playerIds").equals(id)
    this.version(1).stores({
      players: "++id, name, createdAt",
      games: "++id, mode, createdAt, *playerIds",
      events: "++id, gameId, type, [gameId+type]",
    });
  }
}

export const db = new AppDatabase();
