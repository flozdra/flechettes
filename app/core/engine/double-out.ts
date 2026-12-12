import { Sections } from "~/core/sections";
import type {
  DoubleOutGame,
  DoubleOutGameState,
  DoubleOutGameStats,
  DoubleOutTurnHistoryEntry,
  GameEvent,
  SectionId,
  ThrowInTurn,
} from "~/core/types";

export function computeGameState(
  game: DoubleOutGame,
  events: GameEvent[],
): DoubleOutGameState {
  const { playerIds, config } = game;
  const { startingScore, doubleOut } = config;

  const scores = new Map<number, number>(
    playerIds.map((id) => [id, startingScore]),
  );

  let turnIndex = 0;
  let isBust = false;
  let isFinished = false;
  let winnerId: number | null = null;
  const turnHistory: DoubleOutTurnHistoryEntry[] = [];
  const currentThrows: ThrowInTurn[] = [];
  let scoreAtTurnStart = new Map(scores);

  for (const event of events) {
    if (isFinished) break;
    const currentPlayerId = playerIds[turnIndex % playerIds.length];

    if (event.type === "throwRecorded") {
      const { sectionId } = event.payload;
      currentThrows.push(event.payload);

      if (!isBust) {
        const remaining = scores.get(currentPlayerId)! - Sections[sectionId].score;
        if (isBustScore(remaining, sectionId, doubleOut)) {
          isBust = true;
        } else {
          scores.set(currentPlayerId, remaining);
        }
      }
    } else if (event.type === "turnConfirmed") {
      const wasBust = isBust;
      if (isBust)
        scores.set(currentPlayerId, scoreAtTurnStart.get(currentPlayerId)!);

      if (!wasBust && scores.get(currentPlayerId) === 0) {
        isFinished = true;
        winnerId = currentPlayerId;
      }

      turnHistory.push({
        playerId: currentPlayerId,
        throws: [...currentThrows],
        isBust: wasBust,
        scoreBefore: scoreAtTurnStart.get(currentPlayerId)!,
        scoreAfter: scores.get(currentPlayerId)!,
      });
      currentThrows.length = 0;
      isBust = false;
      turnIndex++;
      scoreAtTurnStart = new Map(scores);
    }
  }

  const currentPlayerId = playerIds[turnIndex % playerIds.length];
  const roundNumber = Math.ceil((turnIndex + 1) / playerIds.length);
  const ranking = [...playerIds].sort(
    (a, b) => scores.get(a)! - scores.get(b)!,
  );
  const isWinPending = !isFinished && scores.get(currentPlayerId) === 0;

  return {
    currentPlayerId,
    scores,
    isBust,
    canRecordThrow:
      !isFinished && !isWinPending && !isBust && currentThrows.length < 3,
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
  game: DoubleOutGame,
  state: DoubleOutGameState,
): Map<number, DoubleOutGameStats> {
  const stats = new Map<number, DoubleOutGameStats>(
    game.playerIds.map((id) => [
      id,
      {
        totalDartsThrown: 0,
        totalTurnsPlayed: 0,
        totalScoreThrown: 0,
        totalCheckoutAttempts: 0,
        totalCheckoutsConverted: 0,
        bestFinishDouble: null,
        bestFinishAny: null,
      },
    ]),
  );

  for (const turn of state.turnHistory) {
    const playerStats = stats.get(turn.playerId)!;
    playerStats.totalDartsThrown += turn.throws.length;
    playerStats.totalTurnsPlayed += 1;
    playerStats.totalScoreThrown += turn.scoreBefore - turn.scoreAfter;
    if (turn.scoreBefore <= 170) playerStats.totalCheckoutAttempts += 1;

    if (!turn.isBust && turn.scoreAfter === 0) {
      playerStats.totalCheckoutsConverted += 1;
      playerStats.bestFinishAny = bestOf(
        playerStats.bestFinishAny,
        turn.scoreBefore,
      );
      if (turn.throws[turn.throws.length - 1]?.sectionId.startsWith("D")) {
        playerStats.bestFinishDouble = bestOf(
          playerStats.bestFinishDouble,
          turn.scoreBefore,
        );
      }
    }
  }

  return stats;
}

function isBustScore(
  remaining: number,
  sectionId: SectionId,
  doubleOut: boolean,
): boolean {
  if (remaining < 0) return true;
  if (doubleOut && remaining === 1) return true;
  if (doubleOut && remaining === 0 && !sectionId.startsWith("D")) return true;
  return false;
}

function bestOf(a: number | null, b: number | null): number | null {
  if (a === null) return b;
  if (b === null) return a;
  return Math.max(a, b);
}
