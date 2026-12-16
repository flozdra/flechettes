import { describe, it, expect } from "vitest";
import { computePlayerSummaries } from "./summary";
import type { Game } from "~/core/types";

function game(overrides: Partial<Game>): Game {
  return {
    id: 1,
    mode: "doubleOut",
    playerIds: [1, 2],
    winnerId: null,
    createdAt: new Date(),
    config: { startingScore: 501, doubleOut: true },
    ...overrides,
  } as Game;
}

describe("computePlayerSummaries", () => {
  it("compte uniquement les parties terminées", () => {
    const summaries = computePlayerSummaries([
      game({ id: 1, winnerId: 1 }),
      game({ id: 2, winnerId: null }),
    ]);
    expect(summaries).toEqual(
      expect.arrayContaining([
        { playerId: 1, gamesPlayed: 1, gamesWon: 1 },
        { playerId: 2, gamesPlayed: 1, gamesWon: 0 },
      ]),
    );
  });

  it("agrège sur plusieurs modes", () => {
    const summaries = computePlayerSummaries([
      game({ id: 1, winnerId: 1 }),
      game({ id: 2, mode: "cricket", winnerId: 2, config: { targets: [] } } as Partial<Game>),
    ]);
    expect(summaries.find((s) => s.playerId === 1)).toEqual({
      playerId: 1,
      gamesPlayed: 2,
      gamesWon: 1,
    });
  });

  it("retourne une liste vide sans partie terminée", () => {
    expect(computePlayerSummaries([game({})])).toEqual([]);
  });
});
