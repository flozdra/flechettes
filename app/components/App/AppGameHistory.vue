<script lang="ts" setup>
import { ref } from "vue";
import type { Game } from "~/core/types";

const { loading, games, deleteGame } = useGames();
const { getPlayerName } = usePlayers();

function confirmDeleteGame(gameId: number) {
  if (
    confirm(
      "Êtes-vous sûr de vouloir supprimer cette partie ?\nToutes les données associées seront perdues.",
    )
  ) {
    deleteGame(gameId);
  }
}

function navigateToGame(game: Game) {
  if (game.mode === "501" || game.mode === "301") {
    navigateTo(`/double-out-${game.id}`);
  } else if (game.mode === "halve_it") {
    navigateTo(`/halve-it-${game.id}`);
  } else if (game.mode === "cricket") {
    navigateTo(`/cricket-${game.id}`);
  }
}

/**
 * Pagination
 */
const page = ref(1);
const perPage = 10;
const rows = computed(() => {
  return games.value.slice((page.value - 1) * perPage, page.value * perPage);
});
</script>

<template>
  <div class="space-y-1.5">
    <p class="font-bold text-2xl">Dernières parties</p>

    <USkeleton v-if="loading" class="h-120" />
    <div v-else>
      <UTable
        :data="rows"
        :columns="[
          { accessorKey: 'state', header: 'Mode de jeu' },
          { accessorKey: 'players', header: 'Joueurs' },
          { accessorKey: 'round', header: 'Tour' },
          { accessorKey: 'winner', header: 'Gagnant' },
          { accessorKey: 'createdAt', header: 'Créé le' },
          { id: 'actions' },
        ]"
        @select="(_, row) => navigateToGame(row.original)"
      >
        <template #state-cell="{ row }">
          <UBadge
            v-if="row.original.mode === '501' || row.original.mode === '301'"
            :color="row.original.mode === '301' ? 'primary' : 'warning'"
          >
            Double Out · {{ row.original.mode }}
          </UBadge>
          <UBadge v-else-if="row.original.mode === 'cricket'" color="info">
            Cricket
          </UBadge>
          <UBadge
            v-else-if="row.original.mode === 'halve_it'"
            color="neutral"
            size="md"
          >
            Halve It
          </UBadge>
        </template>
        <template #createdAt-cell="{ cell }">
          {{
            cell.row.original.createdAt.toLocaleString("fr-FR", {
              day: "numeric",
              month: "long",
              year: "numeric",
              hour: "numeric",
              minute: "numeric",
              hour12: false,
            })
          }}
        </template>
        <template #round-cell="{ cell }">
          {{ cell.row.original.winnerId !== null ? "Terminée" : "En cours" }}
        </template>
        <template #players-cell="{ cell }">
          <span class="flex gap-1">
            <template
              v-for="(player, i) in cell.row.original.playerIds"
              :key="i"
            >
              <template v-if="i > 0"> - </template>
              {{ getPlayerName(player) }}
            </template>
          </span>
        </template>
        <template #winner-cell="{ cell }">
          <span>
            {{
              cell.row.original.winnerId !== null
                ? "🏆 " + getPlayerName(cell.row.original.winnerId)
                : "-"
            }}
          </span>
        </template>
        <template #actions-cell="{ cell }">
          <div class="text-right">
            <UDropdownMenu
              :content="{ align: 'end' }"
              :items="[
                // {
                //   label: 'Revanche',
                //   onSelect: () => cell.row.original.revenge(),
                // },
                {
                  label: 'Supprimer',
                  onSelect: () => confirmDeleteGame(cell.row.original.id),
                },
              ]"
            >
              <UButton
                icon="i-lucide-ellipsis-vertical"
                color="neutral"
                variant="ghost"
                class="ml-auto"
              />
            </UDropdownMenu>
          </div>
        </template>
      </UTable>

      <div class="border-default border-t flex justify-center pt-4">
        <UPagination
          v-model:page="page"
          :items-per-page="perPage"
          :total="games.length"
        />
      </div>
    </div>
  </div>
</template>
