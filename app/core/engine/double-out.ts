import type {
  DoubleOutGame,
  DoubleOutGameState,
  DoubleOutGameStats,
  GameEvent,
  SectionId,
  ThrowInTurn,
  TurnHistoryEntry,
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
  const turnHistory: TurnHistoryEntry[] = [];
  const currentThrows: ThrowInTurn[] = [];
  let scoreAtTurnStart = new Map(scores);

  for (const event of events) {
    if (isFinished) break;
    const currentPlayerId = playerIds[turnIndex % playerIds.length];

    if (event.type === "throw_recorded") {
      const { sectionId, coordinates, throwIndex } = event.payload;
      currentThrows.push({ sectionId, coordinates, throwIndex });

      if (!isBust) {
        const remaining = scores.get(currentPlayerId)! - scoreOf(sectionId);
        if (isBustScore(remaining, sectionId, doubleOut)) {
          isBust = true;
        } else {
          scores.set(currentPlayerId, remaining);
        }
      }
    } else if (event.type === "turn_confirmed") {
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
  events: GameEvent[],
): Map<number, DoubleOutGameStats> {
  const { playerIds, config } = game;
  const { startingScore, doubleOut } = config;

  const stats = new Map<number, DoubleOutGameStats>(
    playerIds.map((id) => [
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

  const scores = new Map<number, number>(
    playerIds.map((id) => [id, startingScore]),
  );
  let turnIndex = 0;
  let isBust = false;
  let isFinished = false;
  const currentThrows: ThrowInTurn[] = [];
  let scoreAtTurnStart = new Map(scores);

  for (const event of events) {
    if (isFinished) break;
    const currentPlayerId = playerIds[turnIndex % playerIds.length];

    if (event.type === "throw_recorded") {
      const { sectionId, coordinates, throwIndex } = event.payload;
      currentThrows.push({ sectionId, coordinates, throwIndex });

      if (!isBust) {
        const remaining = scores.get(currentPlayerId)! - scoreOf(sectionId);
        if (isBustScore(remaining, sectionId, doubleOut)) {
          isBust = true;
        } else {
          scores.set(currentPlayerId, remaining);
        }
      }
    } else {
      // turn_confirmed
      const playerStats = stats.get(currentPlayerId)!;
      const startScore = scoreAtTurnStart.get(currentPlayerId)!;
      const wasBust = isBust;

      if (isBust) scores.set(currentPlayerId, startScore);

      playerStats.totalDartsThrown += currentThrows.length;
      playerStats.totalTurnsPlayed += 1;
      if (startScore <= 170) playerStats.totalCheckoutAttempts += 1;

      if (!wasBust && scores.get(currentPlayerId) === 0) {
        isFinished = true;
        playerStats.totalCheckoutsConverted += 1;
        playerStats.bestFinishAny = bestOf(
          playerStats.bestFinishAny,
          startScore,
        );
        const lastThrow = currentThrows[currentThrows.length - 1];
        if (lastThrow?.sectionId.startsWith("D")) {
          playerStats.bestFinishDouble = bestOf(
            playerStats.bestFinishDouble,
            startScore,
          );
        }
      }

      currentThrows.length = 0;
      isBust = false;
      turnIndex++;
      scoreAtTurnStart = new Map(scores);
    }
  }

  for (const [playerId, playerStats] of stats) {
    playerStats.totalScoreThrown = startingScore - scoreAtTurnStart.get(playerId)!;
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
