<script lang="ts" setup>
import type { DoubleOutGameStats } from "~/core/types";

interface Props {
  winnerId: number | null;
  scores: Map<number, number>;
  liveStats: Map<number, DoubleOutGameStats>;
  doubleOut: boolean;
}
const props = defineProps<Props>();
const emit = defineEmits<{ undo: []; revenge: [] }>();

const { getPlayerName } = usePlayers();
const { confetti } = useConfetti();
onMounted(confetti);

const ranking = computed(() => {
  if (props.winnerId === null) return [];
  return [...props.scores.entries()]
    .map(([playerId, score]) => ({ playerId, score }))
    .filter((entry) => entry.playerId !== props.winnerId)
    .sort((a, b) => a.score - b.score);
});

function avg(playerId: number): string {
  const s = props.liveStats.get(playerId);
  if (!s || s.totalDartsThrown === 0) return "-";
  return ((s.totalScoreThrown / s.totalDartsThrown) * 3).toFixed(1);
}

function dartsThrown(playerId: number): number {
  return props.liveStats.get(playerId)?.totalDartsThrown ?? 0;
}

function checkoutLabel(playerId: number): string | null {
  const s = props.liveStats.get(playerId);
  if (!s || s.totalCheckoutAttempts === 0) return null;
  const pct = Math.round((s.totalCheckoutsConverted / s.totalCheckoutAttempts) * 100);
  return `${pct}% checkout`;
}

function bestFinish(playerId: number): number | null {
  const s = props.liveStats.get(playerId);
  if (!s) return null;
  return props.doubleOut ? s.bestFinishDouble : s.bestFinishAny;
}
</script>

<template>
  <div
    v-if="props.winnerId"
    class="backdrop-blur-lg bg-default/80 flex flex-col font-bold items-center justify-center p-8 z-10"
  >
    <div class="lg:text-6xl text-4xl text-center">
      <span class="lg:text-6xl text-5xl">🥇</span>
      {{ getPlayerName(props.winnerId) }}
    </div>
    <p class="font-normal mb-6 text-muted text-sm">
      {{ avg(props.winnerId) }} moy.
      · {{ dartsThrown(props.winnerId) }} fléchettes
      <template v-if="checkoutLabel(props.winnerId)">
        · {{ checkoutLabel(props.winnerId) }}
      </template>
      <template v-if="bestFinish(props.winnerId)">
        · Finish {{ bestFinish(props.winnerId) }}
      </template>
    </p>

    <div class="leading-relaxed lg:text-4xl max-w-sm mb-6 mx-auto text-2xl">
      <div v-for="(rank, i) in ranking" :key="i" class="flex items-start">
        <div
          class="flex items-center lg:min-w-16 min-w-12 relative shrink-0"
          :class="i > 1 && 'text-2xl pl-2'"
        >
          {{ i === 0 ? "🥈" : i === 1 ? "🥉" : i + 2 }}
        </div>
        <div>
          <span>{{ getPlayerName(rank.playerId) }}</span>
          <p class="font-normal text-muted text-xs">
            {{ avg(rank.playerId) }} moy.
            · {{ dartsThrown(rank.playerId) }} fléchettes
          </p>
        </div>
      </div>
    </div>

    <div
      class="flex flex-wrap gap-x-3 gap-y-1.5 items-center justify-center mb-24"
    >
      <UButton
        color="primary"
        icon="i-lucide-rotate-ccw"
        size="xl"
        @click="emit('revenge')"
      >
        Revanche
      </UButton>
      <UButton
        color="primary"
        variant="subtle"
        icon="i-lucide-home"
        size="xl"
        :to="'/'"
      >
        Retour au menu
      </UButton>
      <div class="basis-full" />
      <UButton
        color="error"
        icon="i-lucide-undo"
        size="xl"
        @click="emit('undo')"
      >
        Annuler la dernière flèche
      </UButton>
    </div>
  </div>
</template>
