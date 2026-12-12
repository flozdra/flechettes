import { describe, it, expect } from "vitest";
import { computeGameState, computeLiveStats as statsFromState } from "./cricket";
import type { CricketGame, GameEvent, SectionId } from "~/core/types";

const computeLiveStats = (game: Parameters<typeof statsFromState>[0], events: GameEvent[]) =>
  statsFromState(game, computeGameState(game, events) as never);


const game: CricketGame = {
  id: 1,
  mode: "cricket",
  playerIds: [1, 2],
  winnerId: null,
  createdAt: new Date(),
  config: {
    targets: [
      { name: "15", sectionIds: ["S15", "D15", "T15"] },
      { name: "16", sectionIds: ["S16", "D16", "T16"] },
      { name: "Bull", sectionIds: ["SB", "DB"] },
    ],
  },
};

function throw_(
  playerId: number,
  sectionId: SectionId,
  _throwIndex: 1 | 2 | 3,
): GameEvent {
  return {
    id: Math.random() as unknown as number,
    gameId: 1,
    type: "throwRecorded",
    createdAt: new Date(),
    payload: { sectionId, coordinates: { x: 0, y: 0 } },
  };
}

function confirm(_playerId: number): GameEvent {
  return {
    id: Math.random() as unknown as number,
    gameId: 1,
    type: "turnConfirmed",
    createdAt: new Date(),
  };
}

// ─── computeGameState ────────────────────────────────────────────────────────

describe("computeGameState — Cricket", () => {
  describe("état initial (aucun événement)", () => {
    it("premier joueur est le joueur courant", () => {
      expect(computeGameState(game, []).currentPlayerId).toBe(1);
    });

    it("hits initialisés à 0 pour chaque joueur et chaque cible", () => {
      const { hits } = computeGameState(game, []);
      expect(hits.get(1)).toEqual([0, 0, 0]);
      expect(hits.get(2)).toEqual([0, 0, 0]);
    });

    it("canRecordThrow=true, canConfirm=true, isFinished=false", () => {
      const state = computeGameState(game, []);
      expect(state.canRecordThrow).toBe(true);
      expect(state.canConfirm).toBe(true);
      expect(state.isFinished).toBe(false);
    });

    it("historique vide", () => {
      expect(computeGameState(game, []).turnHistory).toHaveLength(0);
    });
  });

  describe("ThrowRecorded — comptage des hits", () => {
    it("S15 ajoute 1 hit sur la cible 0 (mais pas avant la confirmation)", () => {
      const events = [throw_(1, "S15", 1)];
      const { hits } = computeGameState(game, events);
      // Les hits sont accumulés au fil des lancers (état courant du tour ouvert)
      expect(hits.get(1)![0]).toBe(1);
    });

    it("D15 ajoute 2 hits sur la cible 0", () => {
      const events = [throw_(1, "D15", 1)];
      expect(computeGameState(game, events).hits.get(1)![0]).toBe(2);
    });

    it("T15 ajoute 3 hits sur la cible 0 → fermée d'un coup", () => {
      const events = [throw_(1, "T15", 1)];
      expect(computeGameState(game, events).hits.get(1)![0]).toBe(3);
    });

    it("DB ajoute 2 hits sur la cible Bull", () => {
      const events = [throw_(1, "DB", 1)];
      expect(computeGameState(game, events).hits.get(1)![2]).toBe(2);
    });

    it("lancer hors cible ne modifie aucun hit", () => {
      const events = [throw_(1, "S20", 1)];
      expect(computeGameState(game, events).hits.get(1)).toEqual([0, 0, 0]);
    });

    it("canRecordThrow=false après 3 lancers", () => {
      const events = [
        throw_(1, "S15", 1),
        throw_(1, "S16", 2),
        throw_(1, "SB", 3),
      ];
      expect(computeGameState(game, events).canRecordThrow).toBe(false);
    });
  });

  describe("TurnConfirmed — rotation", () => {
    it("passe au joueur suivant après confirmation", () => {
      const events = [throw_(1, "S15", 1), confirm(1)];
      expect(computeGameState(game, events).currentPlayerId).toBe(2);
    });

    it("revient au joueur 1 après le tour du joueur 2", () => {
      const events = [confirm(1), confirm(2)];
      const state = computeGameState(game, events);
      expect(state.currentPlayerId).toBe(1);
      expect(state.currentTurn.roundNumber).toBe(2);
    });

    it("place le tour dans turnHistory (isBust=false)", () => {
      const events = [throw_(1, "S15", 1), confirm(1)];
      const { turnHistory } = computeGameState(game, events);
      expect(turnHistory).toHaveLength(1);
      expect(turnHistory[0].playerId).toBe(1);
      expect(turnHistory[0].isBust).toBe(false);
    });

    it("réinitialise currentTurn.throws après confirmation", () => {
      const events = [throw_(1, "S15", 1), confirm(1)];
      expect(computeGameState(game, events).currentTurn.throws).toHaveLength(0);
    });
  });

  describe("Fermeture d'une cible", () => {
    it("cible fermée quand hits >= 3", () => {
      // T15 = 3 hits → fermée d'un seul lancer
      const events = [throw_(1, "T15", 1), confirm(1)];
      expect(computeGameState(game, events).hits.get(1)![0]).toBe(3);
    });

    it("hits plafonné à 3 (pas de sur-hits stockés)", () => {
      // T15 (3 hits) + S15 (1 hit) → on cap à 3
      const events = [throw_(1, "T15", 1), throw_(1, "S15", 2), confirm(1)];
      expect(computeGameState(game, events).hits.get(1)![0]).toBe(3);
    });
  });

  describe("Win pending — cibles toutes fermées en cours de tour", () => {
    it("canRecordThrow=false quand toutes les cibles sont fermées (avant confirmation)", () => {
      // Joueur 1 doit fermer les 3 cibles en un tour
      // T15 → ferme cible 0, T16 → ferme cible 1, T15... → on essaie avec SB+DB pour bull (2+1=3)
      // Plus simple : jeu avec 1 joueur et 1 cible
      const g: CricketGame = {
        ...game,
        playerIds: [1],
        config: {
          targets: [{ name: "15", sectionIds: ["S15", "D15", "T15"] }],
        },
      };
      const events = [throw_(1, "T15", 1)]; // ferme la seule cible
      const state = computeGameState(g, events);
      expect(state.canRecordThrow).toBe(false);
      expect(state.canConfirm).toBe(true);
      expect(state.isFinished).toBe(false); // pas encore confirmé
    });
  });

  describe("Victoire", () => {
    it("isFinished=true après TurnConfirmed qui ferme toutes les cibles", () => {
      const g: CricketGame = {
        ...game,
        playerIds: [1],
        config: { targets: [{ name: "15", sectionIds: ["T15"] }] },
      };
      const events = [throw_(1, "T15", 1), confirm(1)];
      const state = computeGameState(g, events);
      expect(state.isFinished).toBe(true);
      expect(state.winnerId).toBe(1);
      expect(state.canRecordThrow).toBe(false);
      expect(state.canConfirm).toBe(false);
    });

    it("premier joueur à fermer toutes les cibles gagne — joueur 2 gagne", () => {
      const g: CricketGame = {
        ...game,
        config: { targets: [{ name: "15", sectionIds: ["T15"] }] },
      };
      // Joueur 1 passe, joueur 2 ferme tout
      const events: GameEvent[] = [confirm(1), throw_(2, "T15", 1), confirm(2)];
      const state = computeGameState(g, events);
      expect(state.isFinished).toBe(true);
      expect(state.winnerId).toBe(2);
    });

    it("ranking trié : le vainqueur en premier (hits totaux décroissants)", () => {
      const g: CricketGame = {
        ...game,
        config: { targets: [{ name: "15", sectionIds: ["T15"] }] },
      };
      const events: GameEvent[] = [
        throw_(1, "S15", 1),
        confirm(1), // joueur 1 : 1 hit
        throw_(2, "T15", 1),
        confirm(2), // joueur 2 : 3 hits → gagne
      ];
      const state = computeGameState(g, events);
      expect(state.ranking[0]).toBe(2);
      expect(state.ranking[1]).toBe(1);
    });
  });

  describe("Pass", () => {
    it("hits inchangés et rotation valide après un pass", () => {
      const events = [confirm(1)];
      const state = computeGameState(game, events);
      expect(state.hits.get(1)).toEqual([0, 0, 0]);
      expect(state.currentPlayerId).toBe(2);
    });

    it("turnHistory marque le pass (0 lancers)", () => {
      const events = [confirm(1)];
      expect(computeGameState(game, events).turnHistory[0].throws).toHaveLength(
        0,
      );
    });
  });
});

// ─── computeLiveStats ────────────────────────────────────────────────────────

describe("computeLiveStats — Cricket", () => {
  describe("aucun tour confirmé", () => {
    it("retourne une entrée par joueur avec tout à 0", () => {
      const stats = computeLiveStats(game, []);
      expect(stats.size).toBe(2);
      expect(stats.get(1)).toMatchObject({
        totalTargetsClosed: 0,
      });
    });

  });

  describe("totalTargetsClosed", () => {
    it("incrémenté quand une cible atteint 3 hits après confirmation", () => {
      const events: GameEvent[] = [throw_(1, "T15", 1), confirm(1)];
      expect(computeLiveStats(game, events).get(1)!.totalTargetsClosed).toBe(1);
    });

    it("pas de double-comptage si une cible déjà fermée reçoit d'autres hits", () => {
      // T15 ferme la cible 0, puis S15 ne la ré-ouvre pas
      const events: GameEvent[] = [
        throw_(1, "T15", 1),
        confirm(1), // ferme cible 0
        throw_(1, "S15", 1),
        confirm(1), // hits supplémentaires
        confirm(2),
      ];
      expect(computeLiveStats(game, events).get(1)!.totalTargetsClosed).toBe(1);
    });

    it("compte plusieurs cibles fermées", () => {
      const events: GameEvent[] = [
        throw_(1, "T15", 1),
        throw_(1, "T16", 2),
        confirm(1), // ferme cibles 0 et 1
        confirm(2),
      ];
      expect(computeLiveStats(game, events).get(1)!.totalTargetsClosed).toBe(2);
    });
  });
});
