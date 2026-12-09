import type {
  CricketGame,
  CricketGameState,
  CricketGameStats,
  GameEvent,
  SectionId,
  ThrowInTurn,
  TurnHistoryEntry,
} from "~/core/types";

export function computeGameState(
  game: CricketGame,
  events: GameEvent[],
): CricketGameState {
  const {
    playerIds,
    config: { targets },
  } = game;

  const hits = new Map<number, number[]>(
    playerIds.map((id) => [id, targets.map(() => 0)]),
  );

  let turnIndex = 0;
  let isFinished = false;
  let winnerId: number | null = null;
  const turnHistory: TurnHistoryEntry[] = [];
  const currentThrows: ThrowInTurn[] = [];

  for (const event of events) {
    if (isFinished) break;
    const currentPlayerId = playerIds[turnIndex % playerIds.length];

    if (event.type === "throw_recorded") {
      const { sectionId, coordinates, throwIndex } = event.payload;
      currentThrows.push({ sectionId, coordinates, throwIndex });
      applyThrow(hits.get(currentPlayerId)!, targets, sectionId);
    } else {
      // turn_confirmed
      turnHistory.push({
        playerId: currentPlayerId,
        throws: [...currentThrows],
        isBust: false,
      });
      currentThrows.length = 0;
      turnIndex++;

      if (allClosed(hits.get(currentPlayerId)!)) {
        isFinished = true;
        winnerId = currentPlayerId;
      }
    }
  }

  const currentPlayerId = isFinished
    ? playerIds[0]
    : playerIds[turnIndex % playerIds.length];

  // Apply open-turn throws for win-pending detection
  const openHits = cloneHits(hits, playerIds, targets);
  for (const t of currentThrows) {
    applyThrow(openHits.get(currentPlayerId)!, targets, t.sectionId);
  }
  const isWinPending = !isFinished && allClosed(openHits.get(currentPlayerId)!);

  const roundNumber = Math.ceil((turnIndex + 1) / playerIds.length);
  const ranking = rankPlayers(playerIds, hits, targets);

  return {
    currentPlayerId,
    hits,
    canRecordThrow: !isFinished && !isWinPending && currentThrows.length < 3,
    canConfirm: !isFinished,
    isFinished,
    winnerId,
    ranking,
    currentTurn: {
      playerId: currentPlayerId,
      roundNumber,
      throws: currentThrows,
    },
    turnHistory,
  };
}

export function computeLiveStats(
  game: CricketGame,
  events: GameEvent[],
): Map<number, CricketGameStats> {
  const {
    playerIds,
    config: { targets },
  } = game;

  const stats = new Map<number, CricketGameStats>(
    playerIds.map((id) => [id, { totalTargetsClosed: 0, totalHits: 0, totalTurnsPlayed: 0 }]),
  );

  const runningHits = new Map<number, number[]>(
    playerIds.map((id) => [id, targets.map(() => 0)]),
  );

  let turnIndex = 0;
  const currentThrows: ThrowInTurn[] = [];

  for (const event of events) {
    const currentPlayerId = playerIds[turnIndex % playerIds.length];

    if (event.type === "throw_recorded") {
      const { sectionId, coordinates, throwIndex } = event.payload;
      currentThrows.push({ sectionId, coordinates, throwIndex });
    } else {
      // turn_confirmed — commit
      const playerHits = runningHits.get(currentPlayerId)!;
      const playerStats = stats.get(currentPlayerId)!;
      const prevClosed = playerHits.filter((h) => h >= 3).length;

      let hitsThisTurn = 0;
      for (const t of currentThrows) {
        const targetIdx = targets.findIndex((target) =>
          (target.sectionIds as string[]).includes(t.sectionId),
        );
        if (targetIdx !== -1 && playerHits[targetIdx] < 3) {
          hitsThisTurn++;
        }
        applyThrow(playerHits, targets, t.sectionId);
      }

      const nowClosed = playerHits.filter((h) => h >= 3).length;
      playerStats.totalTargetsClosed += nowClosed - prevClosed;
      playerStats.totalHits += hitsThisTurn;
      playerStats.totalTurnsPlayed += 1;

      currentThrows.length = 0;
      turnIndex++;
    }
  }

  return stats;
}

function applyThrow(
  playerHits: number[],
  targets: CricketGame["config"]["targets"],
  sectionId: SectionId,
): void {
  const targetIdx = targets.findIndex((t) =>
    (t.sectionIds as string[]).includes(sectionId),
  );
  if (targetIdx === -1) return;
  playerHits[targetIdx] = Math.min(
    3,
    playerHits[targetIdx] + multiplierOf(sectionId),
  );
}

function multiplierOf(sectionId: SectionId): number {
  if (sectionId === "SB") return 1;
  if (sectionId === "DB") return 2;
  if (sectionId === "OUT") return 0;
  return sectionId[0] === "T" ? 3 : sectionId[0] === "D" ? 2 : 1;
}

function allClosed(playerHits: number[]): boolean {
  return playerHits.every((h) => h >= 3);
}

function cloneHits(
  hits: Map<number, number[]>,
  playerIds: number[],
  targets: CricketGame["config"]["targets"],
): Map<number, number[]> {
  return new Map(
    playerIds.map((id) => [id, [...(hits.get(id) ?? targets.map(() => 0))]]),
  );
}

function rankPlayers(
  playerIds: number[],
  hits: Map<number, number[]>,
  _targets: CricketGame["config"]["targets"],
): number[] {
  return [...playerIds].sort((a, b) => {
    const totalA = (hits.get(a) ?? []).reduce((s, h) => s + Math.min(h, 3), 0);
    const totalB = (hits.get(b) ?? []).reduce((s, h) => s + Math.min(h, 3), 0);
    const diff = totalB - totalA;
    return diff !== 0 ? diff : playerIds.indexOf(a) - playerIds.indexOf(b);
  });
}
