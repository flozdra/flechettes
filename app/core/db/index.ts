import Dexie, { type EntityTable } from "dexie";
import type { Game, GameEvent, Player } from "~/core/types";

class AppDatabase extends Dexie {
  players!: EntityTable<Player, "id">;
  games!: EntityTable<Game, "id">;
  events!: EntityTable<GameEvent, "id">;

  constructor() {
    super("flechettes");
    this.version(1).stores({
      players: "++id, name, createdAt",
      games: "++id, mode, createdAt",
      events: "++id, gameId, type, [gameId+type]",
      player_stats: "++id, &[playerId+gameMode]",
    });
    // Stats are no longer stored: they are computed from games + events.
    this.version(2).stores({
      player_stats: null,
    });
    // Multi-entry index: db.games.where("playerIds").equals(playerId)
    this.version(3).stores({
      games: "++id, mode, createdAt, *playerIds",
    });
  }
}

export const db = new AppDatabase();
