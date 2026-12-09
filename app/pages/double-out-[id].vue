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
  recordThrow,
  confirmTurn,
  undo,
  revenge,
} = useDoubleOutGame(gameId);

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
      <SplitterGroup auto-save-id="double-out-layout" direction="horizontal">
        <SplitterPanel
          class="max-h-full overflow-y-auto p-3 w-40"
          :default-size="20"
        >
          <GameThrowStack
            :player-names="playerNames"
            :throws="throwStack"
            show-total
          />
        </SplitterPanel>

        <SplitterResizeHandle class="bg-accented w-px" />

        <SplitterPanel class="col-span-2 flex-1 p-3 relative">
          <DoubleOutWinner
            v-if="state.winnerId"
            class="absolute inset-0"
            :winner-id="state.winnerId"
            :scores="state.scores"
            :live-stats="liveStats"
            :double-out="game.config.doubleOut"
            @undo="undo"
            @revenge="revenge"
          />

          <GameDartboardTable
            v-if="settings.dartboard === 'table'"
            class="min-h-[calc(100vh-194px)]"
            :disabled="isCurrentTurnOver || state.isBust"
            :hits="currentThrows"
            @hit="recordThrow"
          />
          <GameDartboard
            v-else
            class="max-h-[calc(100vh-194px)]"
            :disabled="isCurrentTurnOver || state.isBust"
            :hits="currentThrows"
            @hit="recordThrow"
          />

          <GameCurrentThrows
            class="mt-3"
            :can-undo="canUndo"
            :current-throws="currentThrows"
            :invalid-turn="state.isBust"
            show-score
            @undo="undo"
            @confirm-throws="confirmTurn"
          />
        </SplitterPanel>

        <SplitterResizeHandle class="bg-accented w-px" />

        <SplitterPanel
          class="flex flex-col gap-3 h-full p-3 w-120"
          :default-size="25"
        >
          <GameRound :round="state.currentTurn.roundNumber" class="mb-3" />
          <DoubleOutPlayerScore
            v-for="([playerId, score], i) in state.scores"
            :key="i"
            :player="{ name: getPlayerName(playerId), score }"
            :is-current-player="state.currentPlayerId === playerId"
            :invalid-turn="state.isBust"
            :initial-score="game.config.startingScore"
            :stats="liveStats.get(playerId)"
          />
        </SplitterPanel>
      </SplitterGroup>
    </div>

    <div v-else class="p-1 space-y-3">
      <GameRound :round="state.currentTurn.roundNumber" />
      <div class="flex gap-1 overflow-x-auto">
        <DoubleOutPlayerScore
          v-for="([playerId, score], i) in state.scores"
          :key="i"
          :player="{ name: getPlayerName(playerId), score }"
          :is-current-player="state.currentPlayerId === playerId"
          :invalid-turn="state.isBust"
          :initial-score="game.config.startingScore"
        />
      </div>

      <DoubleOutWinner
        v-if="state.winnerId"
        class="absolute inset-0"
        :winner-id="state.winnerId"
        :scores="state.scores"
        :live-stats="liveStats"
        :double-out="game.config.doubleOut"
        @undo="undo"
        @revenge="revenge"
      />

      <GameDartboardTable
        v-if="settings.dartboard === 'table'"
        class="min-h-[calc(100vh-344px)]"
        :disabled="isCurrentTurnOver || state.isBust"
        :hits="currentThrows"
        @hit="recordThrow"
      />
      <GameDartboard
        v-else
        class="min-h-[calc(100vh-344px)]"
        :disabled="isCurrentTurnOver || state.isBust"
        :hits="currentThrows"
        @hit="recordThrow"
      />

      <GameCurrentThrowsMobile
        :can-undo="canUndo"
        :current-throws="currentThrows"
        :invalid-turn="state.isBust"
        show-score
        @undo="undo"
        @confirm-throws="confirmTurn"
      />
    </div>
  </div>
</template>
