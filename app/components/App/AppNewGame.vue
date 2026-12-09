<script lang="ts" setup>
import type { CricketGame, DoubleOutGame, HalveItGame } from "~/core/types";
import {
  DEFAULT_CRICKET_TARGETS,
  DEFAULT_HALVE_IT_SEQUENCE,
} from "~/core/presets";

const { loading, activePlayers, addPlayer } = usePlayers();
const search = ref("");

const { createDoubleOut, createCricket, createHalveIt } = useGames();

/**
 * Form
 */
const playerIds = ref<number[]>([]);
const mode = ref<"double_out" | "cricket" | "halve_it">("double_out");

const doubleOutConfig = ref<DoubleOutGame["config"]>({
  startingScore: 501,
  doubleOut: true,
});
const cricketConfig = ref<CricketGame["config"]>({
  targets: structuredClone(DEFAULT_CRICKET_TARGETS),
});
const halveItConfig = ref<HalveItGame["config"]>({
  targetSequence: structuredClone(DEFAULT_HALVE_IT_SEQUENCE),
});

async function createNewPlayer(player: string) {
  const playerName = player.trim();
  if (playerName === "") return;
  // Reuses (and restores) an existing player with the same name
  const newPlayerId = await addPlayer(playerName);
  if (!playerIds.value.includes(newPlayerId)) playerIds.value.push(newPlayerId);
  search.value = "";
}

async function createNewGame() {
  if (mode.value === "double_out") {
    const id = await createDoubleOut(
      toRaw(playerIds.value),
      toRaw(doubleOutConfig.value),
    );
    navigateTo(`/double-out-${id}`);
  } else if (mode.value === "cricket") {
    const id = await createCricket(
      toRaw(playerIds.value),
      toRaw(cricketConfig.value),
    );
    navigateTo(`/cricket-${id}`);
  } else if (mode.value === "halve_it") {
    const id = await createHalveIt(
      toRaw(playerIds.value),
      toRaw(halveItConfig.value),
    );
    navigateTo(`/halve-it-${id}`);
  }
}
</script>

<template>
  <UModal
    title="Nouvelle partie de fléchettes"
    description="Sélectionnez le mode de jeu et les joueurs."
    :ui="{ content: 'max-w-xl' }"
  >
    <UButton block class="p-3 text-xl">Nouvelle partie</UButton>

    <template #body>
      <div class="space-y-3">
        <UFormField label="Joueurs">
          <USelectMenu
            v-model="playerIds"
            v-model:search-term="search"
            :loading="loading"
            autofocus
            :items="activePlayers"
            label-key="name"
            value-key="id"
            placeholder="Sélectionnez les joueurs"
            multiple
            class="w-full"
            size="xl"
            create-item="always"
            clear
            @create="createNewPlayer"
          />
        </UFormField>

        <UFormField label="Mode de jeu">
          <URadioGroup
            v-model="mode"
            variant="table"
            orientation="horizontal"
            :items="[
              { label: 'Cricket', value: 'cricket' },
              { label: 'Double Out', value: 'double_out' },
              { label: 'Halve It', value: 'halve_it' },
            ]"
            size="lg"
          />
        </UFormField>

        <!-- Cricket -->
        <!-- <template v-if="game === 'cricket'">
          <p class="text-muted text-sm">
            Fermez les numéros de 15 à 20 et le bullseye en les touchant trois
            fois chacun.
          </p>
        </template> -->

        <!-- Double Out options -->
        <template v-if="mode === 'double_out'">
          <UFormField
            label="Atteignez exactement 0 points en partant de 501 ou 301."
          >
            <URadioGroup
              v-model="doubleOutConfig.startingScore"
              orientation="horizontal"
              variant="table"
              :items="[
                { label: '501', value: 501 },
                { label: '301', value: 301 },
              ]"
            />
          </UFormField>

          <UFormField>
            <UCheckbox
              v-model="doubleOutConfig.doubleOut"
              label="Finir la partie avec un double"
              size="lg"
            />
          </UFormField>
        </template>

        <!-- Halve It -->
        <!-- <template v-else-if="game === 'halve-it'">
          <p class="text-muted text-sm">
            Marquez le plus de points possible sur une série de sections
            prédéfinies.<br />
            Si vous manquez la section sur un tour, votre score est divisé par
            deux.
          </p>
        </template> -->

        <UButton
          icon="i-lucide-plus"
          block
          size="lg"
          :disabled="playerIds.length === 0"
          @click="createNewGame"
        >
          Nouvelle partie
        </UButton>
      </div>
    </template>
  </UModal>
</template>
