import * as engine from "~/core/engine/cricket";
import type { CricketGame, SectionId } from "~/core/types";

// prettier-ignore
const CricketNumbersList = ["15", "16", "17", "18", "19", "20", "bull"] as const;
type CricketNumbers = (typeof CricketNumbersList)[number];
export type CricketTable = Record<CricketNumbers, number>;

export function getAchievedThrows(table: CricketTable): number {
  return CricketNumbersList.reduce(
    (acc, key) => acc + Math.min(table[key], 3),
    0,
  );
}

function buildCricketTable(
  targets: CricketGame["config"]["targets"],
  hits: number[],
): CricketTable {
  const table: CricketTable = {
    "15": 0,
    "16": 0,
    "17": 0,
    "18": 0,
    "19": 0,
    "20": 0,
    bull: 0,
  };
  targets.forEach((target, i) => {
    const key = target.name as CricketNumbers;
    if (key in table) {
      table[key] = hits[i] ?? 0;
    }
  });
  return table;
}

export function useCricketGame(game: CricketGame) {
  const session = useGameSession(game, engine);
  const { state } = session;

  const isCurrentTurnOver = computed(
    () => !!state.value && !state.value.canRecordThrow && !state.value.isFinished,
  );

  const playerTables = computed<Map<number, CricketTable>>(() => {
    const hitsByPlayer = state.value?.hits ?? new Map<number, number[]>();
    return new Map(
      [...hitsByPlayer].map(([playerId, hits]) => [
        playerId,
        buildCricketTable(game.config.targets, hits),
      ]),
    );
  });

  // Targets the current player has not closed yet.
  const highlights = computed<SectionId[]>(() => {
    if (!state.value) return [];
    const currentHits = state.value.hits.get(state.value.currentPlayerId) ?? [];
    return game.config.targets
      .filter((_, i) => (currentHits[i] ?? 0) < 3)
      .flatMap((t) => t.sectionIds);
  });

  return { ...session, isCurrentTurnOver, playerTables, highlights };
}
