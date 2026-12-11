import { describe, it, expect } from "vitest";
import { computeGameState } from "./double-out";
import type { DoubleOutGame, GameEvent, SectionId } from "~/core/types";

const game501: DoubleOutGame = {
  id: 1,
  mode: "doubleOut",
  playerIds: [1, 2],
  winnerId: null,
  createdAt: new Date(),
  config: { startingScore: 501, doubleOut: true },
};

const coords = { x: 0, y: 0 };

function throwEvent(
  playerId: number,
  sectionId: SectionId,
  throwIndex: 1 | 2 | 3,
  id = Math.random(),
): GameEvent {
  return {
    id: id as unknown as number,
    gameId: 1,
    type: "throwRecorded",
    createdAt: new Date(),
    payload: { playerId, sectionId, coordinates: coords, throwIndex },
  };
}

function confirmEvent(playerId: number, id = Math.random()): GameEvent {
  return {
    id: id as unknown as number,
    gameId: 1,
    type: "turnConfirmed",
    createdAt: new Date(),
    payload: { playerId },
  };
}

describe("computeGameState — DoubleOut", () => {
  describe("état initial (aucun événement)", () => {
    it("premier joueur est le joueur courant", () => {
      const state = computeGameState(game501, []);
      expect(state.currentPlayerId).toBe(1);
    });

    it("scores initialisés à startingScore pour tous les joueurs", () => {
      const state = computeGameState(game501, []);
      expect(state.scores.get(1)).toBe(501);
      expect(state.scores.get(2)).toBe(501);
    });

    it("canRecordThrow=true, canConfirm=true, isFinished=false", () => {
      const state = computeGameState(game501, []);
      expect(state.canRecordThrow).toBe(true);
      expect(state.canConfirm).toBe(true);
      expect(state.isFinished).toBe(false);
    });

    it("tour courant : joueur 1, round 1, 0 lancers", () => {
      const state = computeGameState(game501, []);
      expect(state.currentTurn.playerId).toBe(1);
      expect(state.currentTurn.roundNumber).toBe(1);
      expect(state.currentTurn.throws).toHaveLength(0);
    });

    it("historique vide", () => {
      const state = computeGameState(game501, []);
      expect(state.turnHistory).toHaveLength(0);
    });
  });

  describe("ThrowRecorded — score et currentTurn", () => {
    it("décrémente le score du joueur courant", () => {
      const events = [throwEvent(1, "T20", 1)];
      const state = computeGameState(game501, events);
      expect(state.scores.get(1)).toBe(501 - 60);
      expect(state.scores.get(2)).toBe(501);
    });

    it("accumule les lancers dans currentTurn.throws", () => {
      const events = [throwEvent(1, "T20", 1), throwEvent(1, "T19", 2)];
      const state = computeGameState(game501, events);
      expect(state.currentTurn.throws).toHaveLength(2);
      expect(state.currentTurn.throws[0].sectionId).toBe("T20");
      expect(state.currentTurn.throws[1].sectionId).toBe("T19");
    });
  });

  describe("3 lancers dans un tour", () => {
    it("canRecordThrow=false après 3 lancers", () => {
      const events = [
        throwEvent(1, "S1", 1),
        throwEvent(1, "S1", 2),
        throwEvent(1, "S1", 3),
      ];
      const state = computeGameState(game501, events);
      expect(state.canRecordThrow).toBe(false);
      expect(state.canConfirm).toBe(true);
    });
  });

  describe("TurnConfirmed — rotation", () => {
    it("passe au joueur suivant après confirmation", () => {
      const events = [throwEvent(1, "S20", 1), confirmEvent(1)];
      const state = computeGameState(game501, events);
      expect(state.currentPlayerId).toBe(2);
      expect(state.currentTurn.playerId).toBe(2);
    });

    it("revient au premier joueur après le tour du dernier joueur", () => {
      const events = [
        throwEvent(1, "S1", 1),
        confirmEvent(1),
        throwEvent(2, "S1", 1),
        confirmEvent(2),
      ];
      const state = computeGameState(game501, events);
      expect(state.currentPlayerId).toBe(1);
      expect(state.currentTurn.roundNumber).toBe(2);
    });

    it("place le tour confirmé dans turnHistory", () => {
      const events = [throwEvent(1, "T20", 1), confirmEvent(1)];
      const state = computeGameState(game501, events);
      expect(state.turnHistory).toHaveLength(1);
      expect(state.turnHistory[0].playerId).toBe(1);
      expect(state.turnHistory[0].throws[0].sectionId).toBe("T20");
      expect(state.turnHistory[0].isBust).toBe(false);
    });

    it("réinitialise currentTurn.throws après confirmation", () => {
      const events = [throwEvent(1, "S20", 1), confirmEvent(1)];
      const state = computeGameState(game501, events);
      expect(state.currentTurn.throws).toHaveLength(0);
    });
  });

  describe("Bust — score < 0", () => {
    it("isBust=true si score passe sous 0", () => {
      // Amener joueur 1 à 21, puis lancer T20 → bust
      const setup: GameEvent[] = [];
      for (let i = 0; i < 7; i++) {
        setup.push(throwEvent(1, "T20", 1));
        setup.push(confirmEvent(1));
        setup.push(throwEvent(2, "S1", 1));
        setup.push(confirmEvent(2));
      }
      // joueur 1 : 501 - 7*60 = 81
      setup.push(throwEvent(1, "T20", 1)); // 81-60=21
      setup.push(confirmEvent(1));
      setup.push(throwEvent(2, "S1", 1));
      setup.push(confirmEvent(2));
      setup.push(throwEvent(1, "T20", 1)); // 21-60=-39 → BUST
      const state = computeGameState(game501, setup);
      expect(state.isBust).toBe(true);
      expect(state.canRecordThrow).toBe(false);
    });

    it("TurnConfirmed après bust remet le score d'avant le tour", () => {
      const setup: GameEvent[] = [];
      for (let i = 0; i < 7; i++) {
        setup.push(throwEvent(1, "T20", 1));
        setup.push(confirmEvent(1));
        setup.push(throwEvent(2, "S1", 1));
        setup.push(confirmEvent(2));
      }
      // joueur 1 à 81
      setup.push(throwEvent(1, "T20", 1)); // 81-60=21
      setup.push(confirmEvent(1));
      setup.push(throwEvent(2, "S1", 1));
      setup.push(confirmEvent(2));
      setup.push(throwEvent(1, "T20", 1)); // 21-60=-39 → bust
      setup.push(confirmEvent(1)); // reset à 21
      const state = computeGameState(game501, setup);
      expect(state.scores.get(1)).toBe(21);
      expect(state.isBust).toBe(false);
    });
  });

  describe("Bust — score = 1", () => {
    it("score=1 est un bust — remet le score précédent après TurnConfirmed", () => {
      const game = { ...game501, playerIds: [1] } as DoubleOutGame;
      const events: GameEvent[] = [];
      for (let i = 0; i < 8; i++) {
        events.push(throwEvent(1, "T20", 1));
        events.push(confirmEvent(1));
      }
      // score = 501 - 8*60 = 21
      events.push(throwEvent(1, "S18", 1)); // 21-18=3
      events.push(confirmEvent(1));
      // score = 3 → lance S2 → 3-2=1 → bust
      events.push(throwEvent(1, "S2", 1));
      events.push(confirmEvent(1)); // reset à 3
      const state = computeGameState(game, events);
      expect(state.scores.get(1)).toBe(3);
      expect(state.isBust).toBe(false);
    });
  });

  describe("Win — doubleOut=false", () => {
    it("isFinished=true quand score=0 sur n'importe quelle section", () => {
      const game = {
        ...game501,
        playerIds: [1],
        config: { startingScore: 501, doubleOut: false },
      } as DoubleOutGame;
      const events: GameEvent[] = [];
      for (let i = 0; i < 8; i++) {
        events.push(throwEvent(1, "T20", 1));
        events.push(confirmEvent(1));
      }
      // score = 21
      events.push(throwEvent(1, "S20", 1)); // 21-20=1
      events.push(throwEvent(1, "S1", 2)); // 1-1=0 → win pending (score=0, confirm requis)
      const pending = computeGameState(game, events);
      expect(pending.isFinished).toBe(false);
      expect(pending.canRecordThrow).toBe(false);
      expect(pending.canConfirm).toBe(true);

      events.push(confirmEvent(1)); // → isFinished=true
      const state = computeGameState(game, events);
      expect(state.isFinished).toBe(true);
      expect(state.winnerId).toBe(1);
      expect(state.canRecordThrow).toBe(false);
      expect(state.canConfirm).toBe(false);
    });
  });

  describe("Win — doubleOut=true", () => {
    it("isFinished=true uniquement sur un double", () => {
      const game = { ...game501, playerIds: [1] } as DoubleOutGame;
      const events: GameEvent[] = [];
      for (let i = 0; i < 7; i++) {
        events.push(throwEvent(1, "T20", 1));
        events.push(confirmEvent(1));
      }
      // 501 - 420 = 81
      events.push(throwEvent(1, "T20", 1)); // 81-60=21
      events.push(throwEvent(1, "S1", 2)); // 21-1=20
      events.push(confirmEvent(1));
      events.push(throwEvent(1, "D10", 1)); // 20-20=0 sur double → win pending
      events.push(confirmEvent(1)); // → isFinished=true
      const state = computeGameState(game, events);
      expect(state.isFinished).toBe(true);
      expect(state.winnerId).toBe(1);
    });
  });

  describe("Bust — doubleOut=true, score=0 sur non-double", () => {
    it("bust si score atteint 0 sur une section simple", () => {
      const game = { ...game501, playerIds: [1] } as DoubleOutGame;
      const events: GameEvent[] = [];
      for (let i = 0; i < 7; i++) {
        events.push(throwEvent(1, "T20", 1));
        events.push(confirmEvent(1));
      }
      // 81
      events.push(throwEvent(1, "T20", 1)); // 81-60=21
      events.push(throwEvent(1, "S1", 2)); // 21-1=20
      events.push(confirmEvent(1));
      events.push(throwEvent(1, "S20", 1)); // 20-20=0 sur simple → bust
      const state = computeGameState(game, events);
      expect(state.isBust).toBe(true);
      expect(state.isFinished).toBe(false);
    });
  });

  describe("Pass — TurnConfirmed sans lancers", () => {
    it("score inchangé et rotation valide après un Pass", () => {
      const events = [confirmEvent(1)];
      const state = computeGameState(game501, events);
      expect(state.scores.get(1)).toBe(501);
      expect(state.currentPlayerId).toBe(2);
      expect(state.isBust).toBe(false);
    });

    it("turnHistory marque le Pass (0 lancers, isBust=false)", () => {
      const events = [confirmEvent(1)];
      const state = computeGameState(game501, events);
      expect(state.turnHistory[0].throws).toHaveLength(0);
      expect(state.turnHistory[0].isBust).toBe(false);
    });
  });
});
