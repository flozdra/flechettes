<script lang="ts" setup>
import type { CricketGameStats } from "~/core/types";

interface Props {
  playerName: string;
  isCurrentPlayer: boolean;
  table: CricketTable;
  stats?: CricketGameStats;
}
const props = defineProps<Props>();

const dartsPerTarget = computed(() => {
  const s = props.stats;
  if (!s || s.totalTargetsClosed === 0) return null;
  return ((s.totalTurnsPlayed * 3) / s.totalTargetsClosed).toFixed(1);
});

const precision = computed(() => {
  const s = props.stats;
  if (!s || s.totalTurnsPlayed === 0) return null;
  return Math.round((s.totalHits / (s.totalTurnsPlayed * 3)) * 100);
});
</script>

<template>
  <div
    class="border border-accented pb-4 pt-2 px-4 relative rounded-lg space-y-3 text-center transition-colors"
    :class="
      isCurrentPlayer
        ? 'border bg-primary/10 border-primary/25 '
        : 'opacity-60 italic font-medium'
    "
  >
    <div class="font-bold text-3xl">
      {{ playerName }}
    </div>
    <UBadge variant="outline" class="absolute right-2 top-2">
      {{ getAchievedThrows(table) }} / 21
    </UBadge>

    <div class="flex font-bold justify-between rounded-lg text-lg">
      <CricketScoreIcon label="Bull" :score="table.bull" />
      <CricketScoreIcon label="20" :score="table[20]" />
      <CricketScoreIcon label="19" :score="table[19]" />
      <CricketScoreIcon label="18" :score="table[18]" />
      <CricketScoreIcon label="17" :score="table[17]" />
      <CricketScoreIcon label="16" :score="table[16]" />
      <CricketScoreIcon label="15" :score="table[15]" />
    </div>

    <UProgress
      class="mt-3"
      :model-value="getAchievedThrows(table)"
      :max="21"
      color="primary"
    />

    <p
      v-if="dartsPerTarget !== null || precision !== null"
      class="font-normal text-muted text-sm"
    >
      <template v-if="dartsPerTarget !== null"
        >{{ dartsPerTarget }} fléch. / section</template
      >
      <template v-if="dartsPerTarget !== null && precision !== null">
        ·
      </template>
      <template v-if="precision !== null">{{ precision }}% précision</template>
    </p>
  </div>
</template>
