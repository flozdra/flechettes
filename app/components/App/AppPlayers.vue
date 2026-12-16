<script lang="ts" setup>
const { loading, players, archivePlayer, restorePlayer } = usePlayers();
</script>

<template>
  <UModal
    title="Joueurs"
    description="Archiver un joueur le retire des nouvelles parties, sans toucher à son historique."
  >
    <UButton icon="i-lucide-users" color="neutral" variant="ghost" />

    <template #body>
      <USkeleton v-if="loading" class="h-32 w-full" />
      <UTable
        v-else
        :data="players"
        :columns="[
          { accessorKey: 'name', header: 'Nom' },
          { accessorKey: 'createdAt', header: 'Date de création' },
          { id: 'actions' },
        ]"
        class="max-h-[360px]"
        :ui="{ th: 'px-0 py-1', td: 'px-0 py-1' }"
        sticky
        empty="Aucun joueur trouvé."
      >
        <template #name-cell="{ cell }">
          <span :class="{ 'text-muted': cell.row.original.archivedAt }">
            {{ cell.row.original.name }}
          </span>
          <UBadge
            v-if="cell.row.original.archivedAt"
            label="Archivé"
            color="neutral"
            variant="subtle"
            size="sm"
            class="ml-2"
          />
        </template>
        <template #createdAt-cell="{ cell }">
          {{
            new Date(cell.row.original.createdAt).toLocaleDateString("fr-FR", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })
          }}
        </template>
        <template #actions-cell="{ cell }">
          <div class="text-right">
            <UDropdownMenu
              :content="{ align: 'end' }"
              :items="[
                cell.row.original.archivedAt
                  ? {
                      label: 'Restaurer',
                      onSelect: () => restorePlayer(cell.row.original.id),
                    }
                  : {
                      label: 'Archiver',
                      onSelect: () => archivePlayer(cell.row.original.id),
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
    </template>
  </UModal>
</template>
