import { liveQuery } from "dexie";
import { db } from "~/core/db";
import type { Game } from "~/core/types";

type DistributiveOmit<T, K extends keyof T> = T extends unknown
  ? Omit<T, K>
  : never;

/** A game to create: its mode, players and config. The rest is filled in. */
export type NewGame = DistributiveOmit<
  Game,
  "id" | "winnerId" | "createdAt" | "legacyKey"
>;

export function useGames() {
  const games = ref<Game[]>([]);
  const loading = ref(true);

  const subscription = liveQuery(() =>
    db.games.orderBy("createdAt").reverse().toArray(),
  ).subscribe({
    next(value) {
      games.value = value;
      loading.value = false;
    },
  });

  onUnmounted(() => subscription.unsubscribe());

  async function createGame(newGame: NewGame): Promise<number> {
    return db.games.add({
      ...newGame,
      config: structuredClone(newGame.config),
      winnerId: null,
      createdAt: new Date(),
    } as Omit<Game, "id">);
  }

  async function deleteGame(id: number): Promise<void> {
    await db.transaction("rw", db.games, db.events, async () => {
      await db.events.where({ gameId: id }).delete();
      await db.games.delete(id);
    });
  }

  return {
    loading,
    games,
    createGame,
    deleteGame,
  };
}
