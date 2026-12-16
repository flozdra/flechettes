import { multiplierOf } from "~/core/sections";
import type {
  CricketGame,
  CricketGameState,
  CricketGameStats,
  CricketTurnHistoryEntry,
  GameEvent,
  SectionId,
  ThrowInTurn,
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
  const turnHistory: CricketTurnHistoryEntry[] = [];
  const currentThrows: ThrowInTurn[] = [];
  let turnEffectiveHits = 0;
  let turnTargetsClosed = 0;

  for (const event of events) {
    if (isFinished) break;
    const currentPlayerId = playerIds[turnIndex % playerIds.length];

    if (event.type === "throwRecorded") {
      const { sectionId } = event.payload;
      currentThrows.push(event.payload);
      const playerHits = hits.get(currentPlayerId)!;
      const targetIdx = targetIndexOf(targets, sectionId);
      const wasOpen = targetIdx !== -1 && playerHits[targetIdx] < 3;
      applyThrow(playerHits, targets, sectionId);
      if (wasOpen) {
        turnEffectiveHits += 1;
        if (playerHits[targetIdx] >= 3) turnTargetsClosed += 1;
      }
    } else if (event.type === "turnConfirmed") {
      turnHistory.push({
        playerId: currentPlayerId,
        throws: [...currentThrows],
        isBust: false,
        effectiveHits: turnEffectiveHits,
        targetsClosed: turnTargetsClosed,
      });
      currentThrows.length = 0;
      turnEffectiveHits = 0;
      turnTargetsClosed = 0;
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
  state: CricketGameState,
): Map<number, CricketGameStats> {
  const stats = new Map<number, CricketGameStats>(
    game.playerIds.map((id) => [
      id,
      { totalTargetsClosed: 0, totalHits: 0, totalTurnsPlayed: 0 },
    ]),
  );

  for (const turn of state.turnHistory) {
    const playerStats = stats.get(turn.playerId)!;
    playerStats.totalTargetsClosed += turn.targetsClosed;
    playerStats.totalHits += turn.effectiveHits;
    playerStats.totalTurnsPlayed += 1;
  }

  return stats;
}

function targetIndexOf(
  targets: CricketGame["config"]["targets"],
  sectionId: SectionId,
): number {
  return targets.findIndex((t) =>
    (t.sectionIds as string[]).includes(sectionId),
  );
}

function applyThrow(
  playerHits: number[],
  targets: CricketGame["config"]["targets"],
  sectionId: SectionId,
): void {
  const targetIdx = targetIndexOf(targets, sectionId);
  if (targetIdx === -1) return;
  playerHits[targetIdx] = Math.min(
    3,
    playerHits[targetIdx] + multiplierOf(sectionId),
  );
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
