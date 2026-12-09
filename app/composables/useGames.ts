import { liveQuery } from "dexie";
import { db } from "~/core/db";
import type {
  CricketGame,
  DoubleOutGame,
  Game,
  HalveItGame,
} from "~/core/types";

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

  async function createDoubleOut(
    playerIds: number[],
    config: DoubleOutGame["config"],
  ): Promise<number> {
    console.log("Creating double out game with config:", config);
    return db.games.add({
      mode: config.startingScore === 501 ? "501" : "301",
      playerIds,
      winnerId: null,
      createdAt: new Date(),
      config: structuredClone(config),
    } as Omit<DoubleOutGame, "id">);
  }

  async function createCricket(
    playerIds: number[],
    config: CricketGame["config"],
  ): Promise<number> {
    return db.games.add({
      mode: "cricket",
      playerIds,
      winnerId: null,
      createdAt: new Date(),
      config: structuredClone(config),
    } as Omit<CricketGame, "id">);
  }

  async function createHalveIt(
    playerIds: number[],
    config: HalveItGame["config"],
  ): Promise<number> {
    return db.games.add({
      mode: "halve_it",
      playerIds,
      winnerId: null,
      createdAt: new Date(),
      config: structuredClone(config),
    } as Omit<HalveItGame, "id">);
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
    createDoubleOut,
    createCricket,
    createHalveIt,
    deleteGame,
  };
}
