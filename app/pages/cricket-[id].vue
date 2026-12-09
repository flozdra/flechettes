<script setup lang="ts">
import { useBreakpoints } from "@vueuse/core";
import { SplitterGroup, SplitterPanel, SplitterResizeHandle } from "reka-ui";

const route = useRoute();
const settings = useSettings();
const { getPlayerName } = usePlayers();

const gameId = Number.parseInt(route.params.id as string);

const {
  loading,
  game,
  state,
  liveStats,
  isCurrentTurnOver,
  canUndo,
  currentThrows,
  throwStack,
  playerTables,
  highlights,
  recordThrow,
  confirmTurn,
  undo,
  revenge,
} = useCricketGame(gameId);

defineShortcuts({
  enter: () => confirmTurn(),
  backspace: () => undo(),
});

const { desktop } = useBreakpoints({ desktop: 1024 });

const playerNames = computed(() =>
  game.value?.playerIds.map((id) => getPlayerName(id)) ?? [],
);
</script>

<template>
  <div v-if="loading" class="p-12 text-center">Loading…</div>
  <div v-else-if="game && state">
    <div v-if="desktop">
      <SplitterGroup auto-save-id="cricket-layout" direction="horizontal">
        <SplitterPanel
          class="max-h-full overflow-y-auto p-3 w-40"
          :default-size="20"
        >
          <GameThrowStack :player-names="playerNames" :throws="throwStack" />
        </SplitterPanel>

        <SplitterResizeHandle class="bg-accented w-px" />

        <SplitterPanel class="col-span-2 flex-1 p-3 relative">
          <CricketWinner
            v-if="state.winnerId"
            class="absolute inset-0"
            :winner-id="state.winnerId"
            :ranking="state.ranking"
            :live-stats="liveStats"
            @undo="undo"
            @revenge="revenge"
          />

          <GameDartboardTable
            v-if="settings.dartboard === 'table'"
            class="min-h-[calc(100vh-194px)]"
            :disabled="isCurrentTurnOver"
            :hits="currentThrows"
            :highlights="highlights"
            @hit="recordThrow"
          />
          <GameDartboard
            v-else
            class="max-h-[calc(100vh-194px)]"
            :disabled="isCurrentTurnOver"
            :hits="currentThrows"
            :highlights="highlights"
            @hit="recordThrow"
          />

          <GameCurrentThrows
            class="mt-3"
            :can-undo="canUndo"
            :current-throws="currentThrows"
            @undo="undo"
            @confirm-throws="confirmTurn"
          />
        </SplitterPanel>

        <SplitterResizeHandle class="bg-accented w-px" />

        <SplitterPanel
          class="flex flex-col gap-3 h-full overflow-y-auto p-3 w-120"
          :default-size="30"
        >
          <GameRound :round="state.currentTurn.roundNumber" class="mb-3" />
          <CricketScoreTable
            v-for="[playerId, table] in playerTables"
            :key="playerId"
            :player-name="getPlayerName(playerId)"
            :is-current-player="state.currentPlayerId === playerId"
            :table="table"
            :stats="liveStats.get(playerId)"
          />
        </SplitterPanel>
      </SplitterGroup>
    </div>

    <div v-else class="p-1 space-y-3">
      <GameRound :round="state.currentTurn.roundNumber" />
      <div class="flex gap-1 overflow-x-auto">
        <CricketScoreTableMobile
          v-for="[playerId, table] in playerTables"
          :key="playerId"
          :player-name="getPlayerName(playerId)"
          :is-current-player="state.currentPlayerId === playerId"
          :table="table"
          :stats="liveStats.get(playerId)"
        />
      </div>

      <CricketWinner
        v-if="state.winnerId"
        class="absolute inset-0"
        :winner-id="state.winnerId"
        :ranking="state.ranking"
        :live-stats="liveStats"
        @undo="undo"
        @revenge="revenge"
      />

      <GameDartboardTable
        v-if="settings.dartboard === 'table'"
        class="min-h-[calc(100vh-344px)]"
        :disabled="isCurrentTurnOver"
        :hits="currentThrows"
        :highlights="highlights"
        @hit="recordThrow"
      />
      <GameDartboard
        v-else
        class="min-h-[calc(100vh-344px)]"
        :disabled="isCurrentTurnOver"
        :hits="currentThrows"
        :highlights="highlights"
        @hit="recordThrow"
      />

      <GameCurrentThrowsMobile
        :can-undo="canUndo"
        :current-throws="currentThrows"
        @undo="undo"
        @confirm-throws="confirmTurn"
      />
    </div>
  </div>
</template>
