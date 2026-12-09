<script lang="ts" setup>
import type { HalveItGameStats } from "~/core/types";

interface Props {
  player: { name: string; score: number };
  isCurrentPlayer: boolean;
  stats?: HalveItGameStats;
}
const props = defineProps<Props>();

const statsLine = computed(() => {
  const s = props.stats;
  if (!s || s.totalRoundsPlayed === 0) return null;
  const hitRate = Math.round((s.totalRoundsHit / s.totalRoundsPlayed) * 100);
  const precision = Math.round((s.totalHits / (s.totalRoundsPlayed * 3)) * 100);
  return `${hitRate}% · ${precision}% préc.`;
});

const projectionLine = computed(() => {
  const s = props.stats;
  if (!s || s.totalRoundsPlayed === 0) return null;
  return `↑ ${s.maxPossibleScore} pts max · ↓ ${s.minPossibleScore} pts min`;
});
</script>

<template>
  <div
    class="border border-accented p-3 rounded-lg space-y-1 text-3xl"
    :class="{
      'opacity-60 italic': !isCurrentPlayer,
      'bg-primary/10 border-primary/50 ': isCurrentPlayer,
    }"
  >
    <div class="flex items-center justify-between">
      <span>{{ player.name }}</span>
      <span>{{ player.score }}</span>
    </div>
    <div v-if="statsLine !== null" class="font-normal text-muted text-sm">
      {{ statsLine }}
    </div>
    <div v-if="projectionLine !== null" class="font-normal text-muted/70 text-xs">
      {{ projectionLine }}
    </div>
  </div>
</template>
