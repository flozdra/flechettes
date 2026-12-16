import { Sections } from "~/core/sections";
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

    if (event.type === "throwRecorded") {
      currentThrows.push(event.payload);
    } else if (event.type === "turnConfirmed") {
      const target = targetSequence[roundIndex];
      const scored = currentThrows
        .filter((t) => (target.sectionIds as string[]).includes(t.sectionId))
        .reduce((sum, t) => sum + Sections[t.sectionId].score, 0);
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
  state: HalveItGameState,
): Map<number, HalveItGameStats> {
  const { targetSequence } = game.config;

  const stats = new Map<number, HalveItGameStats>(
    game.playerIds.map((id) => [
      id,
      {
        totalDartsThrown: 0,
        totalRoundsPlayed: 0,
        totalRoundsHit: 0,
        totalHits: 0,
        maxPossibleScore: 0,
        minPossibleScore: 0,
      },
    ]),
  );

  for (const turn of state.turnHistory) {
    const playerStats = stats.get(turn.playerId)!;
    const targetIds = targetSequence[turn.roundIndex].sectionIds as string[];
    playerStats.totalDartsThrown += turn.throws.length;
    playerStats.totalHits += turn.throws.filter((t) =>
      targetIds.includes(t.sectionId),
    ).length;
    playerStats.totalRoundsPlayed += 1;
    if (!turn.isHalved) playerStats.totalRoundsHit += 1;
  }

  // Best and worst final score still reachable from the current position.
  for (const [id, playerStats] of stats) {
    let maxScore = state.scores.get(id)!;
    let minScore = maxScore;
    for (const target of targetSequence.slice(playerStats.totalRoundsPlayed)) {
      const maxPerDart = (target.sectionIds as SectionId[]).reduce(
        (m, sid) => Math.max(m, Sections[sid].score),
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

function rankPlayers(
  playerIds: number[],
  scores: Map<number, number>,
): number[] {
  return [...playerIds].sort((a, b) => {
    const diff = scores.get(b)! - scores.get(a)!;
    return diff !== 0 ? diff : playerIds.indexOf(a) - playerIds.indexOf(b);
  });
}
