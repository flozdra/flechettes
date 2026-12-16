import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach } from "vitest";
import { db } from "~/core/db";
import { recordThrowCommand } from "./record-throw";
import type { DoubleOutGame } from "~/core/types";

const coords = { x: 0.5, y: 0.5 };

async function seedGame(
  overrides: Partial<DoubleOutGame> = {},
): Promise<number> {
  return db.games.add({
    mode: "doubleOut",
    playerIds: [1, 2],
    winnerId: null,
    createdAt: new Date(),
    config: { startingScore: 501, doubleOut: true },
    ...overrides,
  } as Omit<DoubleOutGame, "id">);
}

beforeEach(async () => {
  await db.events.clear();
  await db.games.clear();
});

describe("recordThrowCommand", () => {
  describe("insertion de l'event", () => {
    it("insère un ThrowRecorded avec la section et les coordonnées", async () => {
      const gameId = await seedGame({ playerIds: [1, 2] });

      await recordThrowCommand(gameId, "T20", coords);

      const events = await db.events.where({ gameId }).toArray();
      expect(events).toHaveLength(1);
      expect(events[0].type).toBe("throwRecorded");
      expect(events[0].payload).toMatchObject({
        sectionId: "T20",
        coordinates: coords,
      });
    });
  });

  describe("sans coordonnées (saisie par la grille)", () => {
    it("enregistre le lancer sans coordonnées", async () => {
      const gameId = await seedGame();

      await recordThrowCommand(gameId, "T20");

      const [event] = await db.events.where({ gameId }).toArray();
      expect(event.payload).toEqual({ sectionId: "T20", coordinates: undefined });
    });
  });

  describe("guard canRecordThrow=false", () => {
    it("ne fait rien si 3 lancers ont déjà été posés dans le tour", async () => {
      const gameId = await seedGame();
      await recordThrowCommand(gameId, "S1", coords);
      await recordThrowCommand(gameId, "S1", coords);
      await recordThrowCommand(gameId, "S1", coords);
      // 4ème appel → no-op
      await recordThrowCommand(gameId, "S5", coords);
      const events = await db.events.where({ gameId }).toArray();
      expect(events).toHaveLength(3);
    });

    it("ne fait rien si le jeu est terminé", async () => {
      // Jeu en open-out avec 1 joueur, amener à 0
      const gameId = await seedGame({
        playerIds: [1],
        config: { startingScore: 1, doubleOut: false },
      });
      await recordThrowCommand(gameId, "S1", coords); // 1-1=0 → win
      await recordThrowCommand(gameId, "S5", coords); // no-op
      const events = await db.events.where({ gameId }).toArray();
      expect(events).toHaveLength(1);
    });
  });
});
