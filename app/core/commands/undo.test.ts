import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach } from "vitest";
import { db } from "~/core/db";
import { undoCommand } from "./undo";
import type {
  DoubleOutGame,
  SectionId,
} from "~/core/types";

const coords = { x: 0, y: 0 };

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

async function addThrow(
  gameId: number,
  playerId: number,
  sectionId: SectionId,
  throwIndex: 1 | 2 | 3,
) {
  return db.events.add({
    gameId,
    type: "throwRecorded",
    createdAt: new Date(),
    payload: { playerId, sectionId, coordinates: coords, throwIndex },
  });
}

async function addConfirm(gameId: number, playerId: number) {
  return db.events.add({
    gameId,
    type: "turnConfirmed",
    createdAt: new Date(),
    payload: { playerId },
  });
}

beforeEach(async () => {
  await db.events.clear();
  await db.games.clear();
});

describe("undoCommand", () => {
  describe("suppression du dernier event", () => {
    it("supprime le dernier ThrowRecorded", async () => {
      const gameId = await seedGame();
      await addThrow(gameId, 1, "T20", 1);
      await addThrow(gameId, 1, "T19", 2);

      await undoCommand(gameId);

      const events = await db.events.where({ gameId }).sortBy("id");
      expect(events).toHaveLength(1);
      expect(events[0].payload).toMatchObject({ sectionId: "T20" });
    });

    it("supprime le dernier TurnConfirmed", async () => {
      const gameId = await seedGame();
      await addThrow(gameId, 1, "T20", 1);
      await addConfirm(gameId, 1);

      await undoCommand(gameId);

      const events = await db.events.where({ gameId }).toArray();
      expect(events).toHaveLength(1);
      expect(events[0].type).toBe("throwRecorded");
    });

    it("no-op si EventLog vide", async () => {
      const gameId = await seedGame();
      await undoCommand(gameId); // pas d'erreur, pas d'effet
      const events = await db.events.where({ gameId }).toArray();
      expect(events).toHaveLength(0);
    });
  });

  describe("undo du TurnConfirmed gagnant", () => {
    async function setupFinishedGame() {
      const gameId = await seedGame({
        playerIds: [1, 2],
        config: { startingScore: 20, doubleOut: false },
      });
      await addThrow(gameId, 1, "S20", 1); // 20-20=0
      const confirmId = await addConfirm(gameId, 1); // → isFinished
      await db.games.update(gameId, { winnerId: 1 });
      return { gameId, confirmId };
    }

    it("remet game.winnerId à null", async () => {
      const { gameId } = await setupFinishedGame();
      await undoCommand(gameId);
      const game = await db.games.get(gameId);
      expect(game!.winnerId).toBeNull();
    });
  });
});
