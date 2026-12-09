<script lang="ts" setup>
import { liveQuery } from "dexie";
import { db } from "~/core/db";
import type { Game } from "~/core/types";
import { computePlayerSummaries } from "~/core/stats/summary";

const { getPlayerName } = usePlayers();

const games = ref<Game[]>([]);
const loading = ref(true);

const gamesSub = liveQuery(() => db.games.toArray()).subscribe({
  next(value) {
    games.value = value;
    loading.value = false;
  },
});

onUnmounted(() => gamesSub.unsubscribe());

const totalGames = computed(() => games.value.length);

const totalGames30Days = computed(() => {
  const threshold = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  return games.value.filter((g) => g.createdAt >= threshold).length;
});

const favoriteMode = computed(() => {
  if (games.value.length === 0) return { name: "N/A", count: 0 };

  const counts: Record<string, number> = {};
  for (const g of games.value) {
    counts[g.mode] = (counts[g.mode] ?? 0) + 1;
  }

  const [mode, count] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]!;
  const names: Record<string, string> = {
    "501": "Double Out · 501",
    "301": "Double Out · 301",
    cricket: "Cricket",
    halve_it: "Halve It",
  };
  return { name: names[mode] ?? mode, count };
});

const bestPlayers = computed(() => {
  return computePlayerSummaries(games.value)
    .map(({ playerId, gamesWon: wins, gamesPlayed: games }) => ({
      name: getPlayerName(playerId),
      wins,
      games,
      ratio: games > 0 ? ((wins / games) * 100).toFixed(1) : "0.0",
      score: wilsonScore(wins, games),
    }))
    .sort((a, b) => b.score - a.score);
});
</script>

<template>
  <div class="gap-3 grid lg:grid-cols-4 md:grid-cols-2">
    <template v-if="loading">
      <USkeleton v-for="i in 4" :key="i" class="h-20 rounded-lg" />
    </template>
    <template v-else>
      <div class="p-3 ring ring-default rounded-lg">
        <p class="text-xs">Total de parties jouées</p>
        <p class="font-bold text-2xl">{{ totalGames }}</p>
        <p class="text-muted text-xs">
          {{ totalGames30Days }} sur les 30 derniers jours
        </p>
      </div>
      <div class="p-3 ring ring-default rounded-lg">
        <p class="text-xs">Mode de jeu préféré</p>
        <p class="font-bold text-2xl">{{ favoriteMode.name }}</p>
        <p class="text-muted text-xs">
          {{ favoriteMode.count }} parties jouées
        </p>
      </div>
      <div class="p-3 ring ring-default rounded-lg">
        <p class="text-xs">Joueur n°1</p>
        <p class="font-bold text-2xl">{{ bestPlayers[0]?.name ?? "N/A" }}</p>
        <p class="text-muted text-xs">
          {{ bestPlayers[0]?.wins ?? 0 }} victoires ·
          {{ bestPlayers[0]?.games ?? 0 }} parties ·
          {{ bestPlayers[0]?.ratio ?? "0.0" }}%
        </p>
      </div>
      <div class="p-3 ring ring-default rounded-lg">
        <p class="text-xs">Joueur n°2</p>
        <p class="font-bold text-2xl">{{ bestPlayers[1]?.name ?? "N/A" }}</p>
        <p class="text-muted text-xs">
          {{ bestPlayers[1]?.wins ?? 0 }} victoires ·
          {{ bestPlayers[1]?.games ?? 0 }} parties ·
          {{ bestPlayers[1]?.ratio ?? "0.0" }}%
        </p>
      </div>
    </template>
  </div>
</template>
