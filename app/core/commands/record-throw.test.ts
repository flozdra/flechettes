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
    it("insère un ThrowRecorded avec le playerId du joueur courant", async () => {
      const gameId = await seedGame({ playerIds: [1, 2] });

      await recordThrowCommand(gameId, "T20", coords);

      const events = await db.events.where({ gameId }).toArray();
      expect(events).toHaveLength(1);
      expect(events[0].type).toBe("throwRecorded");
      expect(events[0].payload).toMatchObject({
        playerId: 1,
        sectionId: "T20",
        coordinates: coords,
      });
    });
  });

  describe("throwIndex", () => {
    it("throwIndex=1 pour le premier lancer du tour", async () => {
      const gameId = await seedGame();
      await recordThrowCommand(gameId, "S1", coords);
      const events = await db.events.where({ gameId }).toArray();
      expect(events[0].payload).toMatchObject({ throwIndex: 1 });
    });

    it("throwIndex=2 pour le deuxième lancer du tour", async () => {
      const gameId = await seedGame();
      await recordThrowCommand(gameId, "S1", coords);
      await recordThrowCommand(gameId, "S2", coords);
      const events = await db.events.where({ gameId }).sortBy("id");
      expect(events[1].payload).toMatchObject({ throwIndex: 2 });
    });

    it("throwIndex=3 pour le troisième lancer du tour", async () => {
      const gameId = await seedGame();
      await recordThrowCommand(gameId, "S1", coords);
      await recordThrowCommand(gameId, "S2", coords);
      await recordThrowCommand(gameId, "S3", coords);
      const events = await db.events.where({ gameId }).sortBy("id");
      expect(events[2].payload).toMatchObject({ throwIndex: 3 });
    });

    it("throwIndex repart à 1 après TurnConfirmed", async () => {
      const gameId = await seedGame();
      await recordThrowCommand(gameId, "S1", coords);
      await db.events.add({
        gameId,
        type: "turnConfirmed",
        createdAt: new Date(),
        payload: { playerId: 1 },
      });
      await recordThrowCommand(gameId, "S5", coords);
      const events = await db.events.where({ gameId }).sortBy("id");
      // dernier event = lancer du joueur 2, throwIndex=1
      expect(events[events.length - 1].payload).toMatchObject({
        throwIndex: 1,
        playerId: 2,
      });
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
