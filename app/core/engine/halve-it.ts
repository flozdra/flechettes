import type {
  HalveItGame,
  HalveItGameState,
  HalveItGameStats,
  HalveItTurnHistoryEntry,
  GameEvent,
  SectionId,
  ThrowInTurn,
} from "~/core/types";

export function computeGameState(
  game: HalveItGame,
  events: GameEvent[],
): HalveItGameState {
  const {
    playerIds,
    config: { targetSequence },
  } = game;
  const totalTurns = playerIds.length * targetSequence.length;

  const scores = new Map<number, number>(playerIds.map((id) => [id, 0]));
  let turnIndex = 0;
  let isFinished = false;
  let winnerId: number | null = null;
  const turnHistory: HalveItTurnHistoryEntry[] = [];
  const currentThrows: ThrowInTurn[] = [];

  for (const event of events) {
    if (isFinished) break;
    const currentPlayerId = playerIds[turnIndex % playerIds.length];
    const roundIndex = Math.floor(turnIndex / playerIds.length);

    if (event.type === "throw_recorded") {
      const { sectionId, coordinates, throwIndex } = event.payload;
      currentThrows.push({ sectionId, coordinates, throwIndex });
    } else {
      // turn_confirmed
      const target = targetSequence[roundIndex];
      const scored = currentThrows
        .filter((t) => (target.sectionIds as string[]).includes(t.sectionId))
        .reduce((sum, t) => sum + scoreOf(t.sectionId), 0);
      const isHalved = scored === 0;

      scores.set(
        currentPlayerId,
        isHalved
          ? Math.ceil(scores.get(currentPlayerId)! / 2)
          : scores.get(currentPlayerId)! + scored,
      );

      turnHistory.push({
        playerId: currentPlayerId,
        throws: [...currentThrows],
        isBust: false,
        isHalved,
        roundIndex,
      });
      currentThrows.length = 0;
      turnIndex++;

      if (turnIndex === totalTurns) {
        isFinished = true;
        const ranking = rankPlayers(playerIds, scores);
        winnerId = ranking[0];
      }
    }
  }

  const currentRoundIndex = Math.min(
    Math.floor(turnIndex / playerIds.length),
    targetSequence.length - 1,
  );
  const currentPlayerId = isFinished
    ? playerIds[0]
    : playerIds[turnIndex % playerIds.length];
  const ranking = rankPlayers(playerIds, scores);

  return {
    currentPlayerId,
    scores,
    currentRoundIndex,
    canRecordThrow: !isFinished && currentThrows.length < 3,
    canConfirm: !isFinished,
    isFinished,
    winnerId,
    ranking,
    currentTurn: {
      playerId: currentPlayerId,
      roundNumber: currentRoundIndex + 1,
      throws: currentThrows,
    },
    turnHistory,
  };
}

export function computeLiveStats(
  game: HalveItGame,
  events: GameEvent[],
): Map<number, HalveItGameStats> {
  const {
    playerIds,
    config: { targetSequence },
  } = game;

  const stats = new Map<number, HalveItGameStats>(
    playerIds.map((id) => [
      id,
      { totalDartsThrown: 0, totalRoundsPlayed: 0, totalRoundsHit: 0, totalHits: 0, maxPossibleScore: 0, minPossibleScore: 0 },
    ]),
  );
  const currentScores = new Map<number, number>(playerIds.map((id) => [id, 0]));

  let turnIndex = 0;
  const currentThrows: ThrowInTurn[] = [];

  for (const event of events) {
    const roundIndex = Math.floor(turnIndex / playerIds.length);
    if (roundIndex >= targetSequence.length) break;

    const currentPlayerId = playerIds[turnIndex % playerIds.length];

    if (event.type === "throw_recorded") {
      const { sectionId, coordinates, throwIndex } = event.payload;
      currentThrows.push({ sectionId, coordinates, throwIndex });
    } else {
      // turn_confirmed — commit stats for this turn
      const target = targetSequence[roundIndex];
      const hitThrows = currentThrows.filter((t) =>
        (target.sectionIds as string[]).includes(t.sectionId),
      );
      const roundScore = hitThrows.reduce((sum, t) => sum + scoreOf(t.sectionId), 0);
      const isHalved = roundScore === 0;
      const prev = currentScores.get(currentPlayerId)!;
      currentScores.set(currentPlayerId, isHalved ? Math.ceil(prev / 2) : prev + roundScore);

      const playerStats = stats.get(currentPlayerId)!;
      playerStats.totalDartsThrown += currentThrows.length;
      playerStats.totalHits += hitThrows.length;
      playerStats.totalRoundsPlayed += 1;
      if (hitThrows.length > 0) playerStats.totalRoundsHit += 1;

      currentThrows.length = 0;
      turnIndex++;
    }
  }

  // Compute max/min possible from current position
  for (const [id, playerStats] of stats) {
    const remaining = targetSequence.slice(playerStats.totalRoundsPlayed);
    let maxScore = currentScores.get(id)!;
    let minScore = currentScores.get(id)!;
    for (const target of remaining) {
      const maxPerDart = (target.sectionIds as SectionId[]).reduce(
        (m, sid) => Math.max(m, scoreOf(sid)),
        0,
      );
      maxScore += 3 * maxPerDart;
      minScore = Math.ceil(minScore / 2);
    }
    playerStats.maxPossibleScore = maxScore;
    playerStats.minPossibleScore = minScore;
  }

  return stats;
}

function scoreOf(sectionId: SectionId): number {
  if (sectionId === "OUT") return 0;
  if (sectionId === "SB") return 25;
  if (sectionId === "DB") return 50;
  const multiplier = sectionId[0] === "D" ? 2 : sectionId[0] === "T" ? 3 : 1;
  return multiplier * parseInt(sectionId.slice(1), 10);
}

function rankPlayers(
  playerIds: number[],
  scores: Map<number, number>,
): number[] {
  return [...playerIds].sort((a, b) => {
    const diff = scores.get(b)! - scores.get(a)!;
    return diff !== 0 ? diff : playerIds.indexOf(a) - playerIds.indexOf(b);
  });
}
