<script lang="ts" setup>
import type { CricketGameStats } from "~/core/types";

interface Props {
  winnerId: number;
  ranking: number[];
  liveStats?: Map<number, CricketGameStats>;
}
const props = defineProps<Props>();
const emit = defineEmits<{ undo: []; revenge: [] }>();

const { getPlayerName } = usePlayers();
const { confetti } = useConfetti();
onMounted(confetti);

const nonWinners = computed(() =>
  props.ranking.filter((id) => id !== props.winnerId),
);

function dartsPerTarget(playerId: number): string | null {
  const s = props.liveStats?.get(playerId);
  if (!s || s.totalTargetsClosed === 0) return null;
  return ((s.totalTurnsPlayed * 3) / s.totalTargetsClosed).toFixed(1);
}

function precision(playerId: number): number | null {
  const s = props.liveStats?.get(playerId);
  if (!s || s.totalTurnsPlayed === 0) return null;
  return Math.round((s.totalHits / (s.totalTurnsPlayed * 3)) * 100);
}

function statsLine(playerId: number): string | null {
  const dpt = dartsPerTarget(playerId);
  const prec = precision(playerId);
  if (!dpt && prec === null) return null;
  const parts: string[] = [];
  if (dpt) parts.push(`${dpt} fléch. / section`);
  if (prec !== null) parts.push(`${prec}% précision`);
  return parts.join(" · ");
}
</script>

<template>
  <div
    class="backdrop-blur-lg bg-default/80 flex flex-col font-bold items-center justify-center p-8 z-10"
  >
    <div class="lg:text-6xl mb-1 text-4xl text-center">
      <span class="lg:text-6xl text-5xl">🥇</span>
      {{ getPlayerName(props.winnerId) }}
    </div>
    <p v-if="statsLine(props.winnerId)" class="font-normal mb-6 text-muted text-sm">
      {{ statsLine(props.winnerId) }}
    </p>
    <div v-else class="mb-6" />

    <div class="leading-relaxed lg:text-4xl max-w-sm mb-6 mx-auto text-2xl">
      <div
        v-for="(playerId, i) in nonWinners"
        :key="playerId"
        class="flex items-start"
      >
        <div
          class="flex items-center lg:min-w-16 min-w-12 relative shrink-0"
          :class="i > 1 && 'text-2xl pl-2'"
        >
          {{ i === 0 ? "🥈" : i === 1 ? "🥉" : i + 2 }}
        </div>
        <div>
          <span>{{ getPlayerName(playerId) }}</span>
          <p v-if="statsLine(playerId)" class="font-normal text-muted text-xs">
            {{ statsLine(playerId) }}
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
