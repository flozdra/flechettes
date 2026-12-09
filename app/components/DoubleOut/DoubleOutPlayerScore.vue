<script lang="ts" setup>
import type { DoubleOutGameStats } from "~/core/types";

interface Props {
  player: { name: string; score: number };
  isCurrentPlayer: boolean;
  invalidTurn: boolean;
  initialScore: number;
  stats?: DoubleOutGameStats;
}
const props = defineProps<Props>();

const isInvalid = computed(() => props.invalidTurn && props.isCurrentPlayer);

const avg = computed(() => {
  const s = props.stats;
  if (!s || s.totalDartsThrown === 0) return null;
  return ((s.totalScoreThrown / s.totalDartsThrown) * 3).toFixed(1);
});
</script>

<template>
  <div
    class="border border-accented p-3 rounded-lg space-y-3 text-3xl transition-colors"
    :class="{
      'opacity-60 italic': !isCurrentPlayer,
      'bg-primary/10 border-primary/50': isCurrentPlayer && !isInvalid,
      'border-error/50 bg-error/10': isInvalid,
    }"
  >
    <div class="flex items-center justify-between">
      <span>{{ player.name }}</span>
      <span :class="{ 'text-error': isInvalid }">{{ player.score }}</span>
    </div>
    <UProgress
      :model-value="initialScore - Math.max(player.score, 0)"
      :max="initialScore"
      :color="isInvalid ? 'error' : 'primary'"
    />
    <p v-if="avg" class="font-normal text-muted text-sm">
      {{ avg }} moy. · {{ stats!.totalDartsThrown }} fléch.
    </p>
  </div>
</template>
