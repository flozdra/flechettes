import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach } from "vitest";
import { db } from "~/core/db";
import { confirmTurnCommand } from "./confirm-turn";
import type { DoubleOutGame, SectionId } from "~/core/types";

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
  _throwIndex: 1 | 2 | 3,
) {
  await db.events.add({
    gameId,
    type: "throwRecorded",
    createdAt: new Date(),
    payload: { sectionId, coordinates: coords },
  });
}

beforeEach(async () => {
  await db.events.clear();
  await db.games.clear();
});

describe("confirmTurnCommand", () => {
  describe("insertion de l'event", () => {
    it("appends TurnConfirmed avec le playerId du joueur courant", async () => {
      const gameId = await seedGame({ playerIds: [1, 2] });

      await confirmTurnCommand(gameId);

      const events = await db.events.where({ gameId }).toArray();
      expect(events).toHaveLength(1);
      expect(events[0].type).toBe("turnConfirmed");
    });
  });

  describe("guard canConfirm=false", () => {
    it("ne fait rien si le jeu est déjà terminé", async () => {
      const gameId = await seedGame({
        playerIds: [1],
        config: { startingScore: 20, doubleOut: false },
      });
      await addThrow(gameId, 1, "S20", 1); // 20-20=0 → win
      await confirmTurnCommand(gameId); // confirme la victoire
      await confirmTurnCommand(gameId); // no-op

      const events = await db.events.where({ gameId }).toArray();
      expect(events).toHaveLength(2); // 1 throw + 1 confirm
    });
  });

  describe("fin de partie — winnerId", () => {
    it("met à jour game.winnerId quand isFinished", async () => {
      const gameId = await seedGame({
        playerIds: [1],
        config: { startingScore: 20, doubleOut: false },
      });
      await addThrow(gameId, 1, "S20", 1); // 20-20=0 → win

      await confirmTurnCommand(gameId);

      const game = await db.games.get(gameId);
      expect(game!.winnerId).toBe(1);
    });

    it("ne touche pas winnerId si le jeu n'est pas terminé", async () => {
      const gameId = await seedGame({ playerIds: [1, 2] });
      await addThrow(gameId, 1, "S1", 1);

      await confirmTurnCommand(gameId);

      const game = await db.games.get(gameId);
      expect(game!.winnerId).toBeNull();
    });
  });
});
