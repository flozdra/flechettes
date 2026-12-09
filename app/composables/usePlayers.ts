import { liveQuery } from "dexie";
import { db } from "~/core/db";
import {
  archivePlayer,
  findOrCreatePlayer,
  restorePlayer,
} from "~/core/players";
import type { Player } from "~/core/types";

export function usePlayers() {
  /** Every player, archived ones included: past games must still resolve names. */
  const players = ref<Player[]>([]);
  const loading = ref(true);

  /** Players that can be picked for a new game */
  const activePlayers = computed(() =>
    players.value.filter((p) => !p.archivedAt),
  );

  const subscription = liveQuery(() =>
    db.players.orderBy("name").toArray(),
  ).subscribe({
    next(value) {
      players.value = value;
      loading.value = false;
    },
  });

  onUnmounted(() => subscription.unsubscribe());

  function getPlayerName(id: number): string {
    return players.value.find((p) => p.id === id)?.name ?? `Joueur ${id}`;
  }

  return {
    loading,
    players,
    activePlayers,
    addPlayer: findOrCreatePlayer,
    archivePlayer,
    restorePlayer,
    getPlayerName,
  };
}
