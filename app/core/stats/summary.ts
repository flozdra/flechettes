import type { Game } from "~/core/types";

export type PlayerSummary = {
  playerId: number;
  gamesPlayed: number;
  gamesWon: number;
};

/**
 * Global per-player summary, computed on demand from finished games.
 * Source of truth: the games themselves (winnerId is derived from the event log).
 */
export function computePlayerSummaries(games: Game[]): PlayerSummary[] {
  const byPlayer = new Map<number, PlayerSummary>();

  for (const game of games) {
    if (game.winnerId === null) continue; // only finished games count
    for (const playerId of game.playerIds) {
      const summary = byPlayer.get(playerId) ?? {
        playerId,
        gamesPlayed: 0,
        gamesWon: 0,
      };
      summary.gamesPlayed += 1;
      if (playerId === game.winnerId) summary.gamesWon += 1;
      byPlayer.set(playerId, summary);
    }
  }

  return [...byPlayer.values()];
}
