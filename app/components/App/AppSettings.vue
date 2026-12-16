<script lang="ts" setup>
import { countPendingLegacyGames, migrateLegacyGames } from "~/core/migration/run";

const settings = useSettings();

/** Old (v1/v2 localStorage) games not yet copied to IndexedDB */
const pendingLegacy = ref<number | null>(null);
const migrating = ref(false);
const migrationMessage = ref("");

async function refreshPendingLegacy() {
  pendingLegacy.value = await countPendingLegacyGames();
}
refreshPendingLegacy();

async function runMigration() {
  migrating.value = true;
  migrationMessage.value = "";
  try {
    const report = await migrateLegacyGames();
    migrationMessage.value =
      `${report.migrated} partie(s) migrée(s)` +
      (report.skipped.length
        ? `, ${report.skipped.length} ignorée(s) : ${report.skipped
            .map((s) => `${s.key} (${s.reason})`)
            .join(", ")}`
        : "");
  } catch (error) {
    migrationMessage.value = `Échec de la migration : ${String(error)}`;
  } finally {
    migrating.value = false;
    await refreshPendingLegacy();
  }
}

const shortcuts = [
  { key: "⌫", action: "Annuler la dernière flèche" },
  { key: "Entrée", action: "Confirmer les flèches" },
];
</script>

<template>
  <UModal
    title="Paramètres"
    description="Gérer les paramètres de l'application."
  >
    <UButton icon="i-lucide-settings" color="neutral" variant="ghost" />
    <template #body>
      <div class="space-y-6 text-sm">
        <div>
          <p class="font-semibold mb-3 text-highlighted">Préférences</p>
          <div class="space-y-3">
            <URadioGroup
              v-model="settings.dartboard"
              variant="table"
              orientation="horizontal"
              :items="[
                { label: 'Cible classique', value: 'dartboard' },
                { label: 'Tableau de score', value: 'table' },
              ]"
            />

            <USwitch
              v-model="settings.autoConfirmThrows"
              label="Confirmation automatique des lancés"
            />
            <USwitch
              v-model="settings.highlightNumbers"
              label="Mise en surbrillance des numéros"
            />
          </div>
        </div>

        <div>
          <p class="font-semibold mb-3 text-highlighted">Anciennes parties</p>
          <p class="mb-2 text-xs">
            <template v-if="pendingLegacy === null">Recherche…</template>
            <template v-else-if="pendingLegacy === 0">
              Toutes les anciennes parties sont migrées.
            </template>
            <template v-else>
              {{ pendingLegacy }} partie(s) de l'ancienne version à migrer.
            </template>
          </p>
          <UButton
            v-if="pendingLegacy"
            :loading="migrating"
            :disabled="migrating"
            label="Migrer les anciennes parties"
            color="neutral"
            variant="outline"
            @click="runMigration"
          />
          <p v-if="migrationMessage" class="mt-2 text-xs">{{ migrationMessage }}</p>
        </div>

        <div>
          <p class="font-semibold mb-3 text-highlighted">Raccourcis clavier</p>
          <div class="flex flex-col gap-2">
            <template v-for="shortcut in shortcuts" :key="shortcut.key">
              <div class="flex gap-1.5 items-center">
                <UKbd class="min-w-12">{{ shortcut.key }}</UKbd>
                <span class="text-xs">{{ shortcut.action }}</span>
              </div>
            </template>
          </div>
        </div>
      </div>
    </template>
  </UModal>
</template>
