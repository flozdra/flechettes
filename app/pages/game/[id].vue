<script setup lang="ts">
import { db } from "~/core/db";

const route = useRoute();
const gameId = Number.parseInt(route.params.id as string);

// The mode never changes once a game exists, so one read is enough to pick the screen.
const game = await db.games.get(gameId);
</script>

<template>
  <GameScreenDoubleOut v-if="game?.mode === 'doubleOut'" :game="game" />
  <GameScreenCricket v-else-if="game?.mode === 'cricket'" :game="game" />
  <GameScreenHalveIt v-else-if="game?.mode === 'halveIt'" :game="game" />
  <div v-else class="p-12 text-center">
    <p class="mb-4">Partie introuvable.</p>
    <UButton to="/">Retour à l'accueil</UButton>
  </div>
</template>
