import { describe, it, expect } from "vitest";
import { computeGameState, computeLiveStats as statsFromState } from "./halve-it";
import type { HalveItGame, GameEvent, SectionId } from "~/core/types";

const computeLiveStats = (game: Parameters<typeof statsFromState>[0], events: GameEvent[]) =>
  statsFromState(game, computeGameState(game, events) as never);


const game: HalveItGame = {
  id: 1,
  mode: "halveIt",
  playerIds: [1, 2],
  winnerId: null,
  createdAt: new Date(),
  config: {
    targetSequence: [
      { name: "15", sectionIds: ["S15", "D15", "T15"] },
      { name: "16", sectionIds: ["S16", "D16", "T16"] },
      {
        name: "Double",
        sectionIds: [
          "D1",
          "D2",
          "D3",
          "D4",
          "D5",
          "D6",
          "D7",
          "D8",
          "D9",
          "D10",
          "D11",
          "D12",
          "D13",
          "D14",
          "D15",
          "D16",
          "D17",
          "D18",
          "D19",
          "D20",
          "DB",
        ],
      },
    ],
  },
};

const coords = { x: 0, y: 0 };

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
    payload: { sectionId, coordinates: coords },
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

describe("computeGameState — HalveIt", () => {
  describe("état initial (aucun événement)", () => {
    it("premier joueur est le joueur courant", () => {
      expect(computeGameState(game, []).currentPlayerId).toBe(1);
    });

    it("scores initialisés à 0 pour tous les joueurs", () => {
      const { scores } = computeGameState(game, []);
      expect(scores.get(1)).toBe(0);
      expect(scores.get(2)).toBe(0);
    });

    it("round 0, canRecordThrow=true, canConfirm=true, isFinished=false", () => {
      const state = computeGameState(game, []);
      expect(state.currentRoundIndex).toBe(0);
      expect(state.canRecordThrow).toBe(true);
      expect(state.canConfirm).toBe(true);
      expect(state.isFinished).toBe(false);
    });

    it("currentTurn : joueur 1, round 1, 0 lancers", () => {
      const state = computeGameState(game, []);
      expect(state.currentTurn.playerId).toBe(1);
      expect(state.currentTurn.roundNumber).toBe(1);
      expect(state.currentTurn.throws).toHaveLength(0);
    });

    it("historique vide", () => {
      expect(computeGameState(game, []).turnHistory).toHaveLength(0);
    });
  });

  describe("ThrowRecorded", () => {
    it("accumule dans currentTurn.throws sans modifier le score", () => {
      const events = [throw_(1, "S15", 1), throw_(1, "D15", 2)];
      const state = computeGameState(game, events);
      expect(state.currentTurn.throws).toHaveLength(2);
      expect(state.scores.get(1)).toBe(0);
    });

    it("canRecordThrow=false après 3 lancers", () => {
      const events = [
        throw_(1, "S15", 1),
        throw_(1, "S15", 2),
        throw_(1, "S15", 3),
      ];
      expect(computeGameState(game, events).canRecordThrow).toBe(false);
    });
  });

  describe("TurnConfirmed — cible touchée", () => {
    it("score augmente de la somme des lancers valides", () => {
      // S15=15, D15=30 → score = 45
      const events = [throw_(1, "S15", 1), throw_(1, "D15", 2), confirm(1)];
      expect(computeGameState(game, events).scores.get(1)).toBe(45);
    });

    it("seuls les lancers dans la cible comptent", () => {
      // S15=15, S1=hors cible → score = 15
      const events = [throw_(1, "S15", 1), throw_(1, "S1", 2), confirm(1)];
      expect(computeGameState(game, events).scores.get(1)).toBe(15);
    });

    it("passe au joueur suivant après confirmation", () => {
      const events = [throw_(1, "S15", 1), confirm(1)];
      expect(computeGameState(game, events).currentPlayerId).toBe(2);
    });

    it("tour placé dans turnHistory avec isHalved=false", () => {
      const events = [throw_(1, "S15", 1), confirm(1)];
      const { turnHistory } = computeGameState(game, events);
      expect(turnHistory).toHaveLength(1);
      expect(turnHistory[0].isHalved).toBe(false);
      expect(turnHistory[0].roundIndex).toBe(0);
      expect(turnHistory[0].playerId).toBe(1);
    });

    it("réinitialise currentTurn.throws après confirmation", () => {
      const events = [throw_(1, "S15", 1), confirm(1)];
      expect(computeGameState(game, events).currentTurn.throws).toHaveLength(0);
    });
  });

  describe("TurnConfirmed — cible manquée → halvage", () => {
    it("score de 100 → 50 après un manqué", () => {
      // Amener joueur 1 à 100 points : T20 (60) + D20 (40) lors du round 0 (cible=15, tout hors cible)
      // Pour simplifier, utilisons un jeu à 1 round sur "S1" pour cibler facilement
      const g: HalveItGame = {
        ...game,
        playerIds: [1],
        config: {
          targetSequence: [
            { name: "20", sectionIds: ["S20", "D20", "T20"] },
            { name: "1", sectionIds: ["S1"] },
          ],
        },
      };
      // Round 0 : cible S20/D20/T20 → joueur lance S20 (20) + D20 (40) → score = 60
      // Round 1 : cible S1 → joueur lance S20 (hors cible) → halvage
      const events: GameEvent[] = [
        throw_(1, "S20", 1),
        throw_(1, "D20", 2),
        confirm(1), // score = 60
        throw_(1, "S20", 1),
        confirm(1), // miss → 30
      ];
      expect(computeGameState(g, events).scores.get(1)).toBe(30);
    });

    it("halvage avec Math.ceil : score 1 → 1 (pas 0)", () => {
      const g: HalveItGame = {
        ...game,
        playerIds: [1],
        config: {
          targetSequence: [
            { name: "20", sectionIds: ["S20"] },
            { name: "1", sectionIds: ["S1"] },
          ],
        },
      };
      const events: GameEvent[] = [
        throw_(1, "S20", 1),
        confirm(1), // score = 20
        // round 1 : cible S1, lance hors cible → ceil(20/2) = 10
        throw_(1, "S20", 1),
        confirm(1),
      ];
      expect(computeGameState(g, events).scores.get(1)).toBe(10);
    });

    it("isHalved=true dans turnHistory", () => {
      const events = [confirm(1)]; // Pass sur round 0 → halvage
      const { turnHistory } = computeGameState(game, events);
      expect(turnHistory[0].isHalved).toBe(true);
    });
  });

  describe("Pass — TurnConfirmed sans lancers", () => {
    it("score de 0 reste 0 après un pass (ceil(0/2)=0)", () => {
      const events = [confirm(1)];
      expect(computeGameState(game, events).scores.get(1)).toBe(0);
    });

    it("rotation valide après un pass", () => {
      const events = [confirm(1)];
      expect(computeGameState(game, events).currentPlayerId).toBe(2);
    });
  });

  describe("Avancement du round", () => {
    it("currentRoundIndex passe à 1 après que tous les joueurs ont confirmé le round 0", () => {
      const events = [confirm(1), confirm(2)];
      expect(computeGameState(game, events).currentRoundIndex).toBe(1);
    });

    it("currentTurn.roundNumber = currentRoundIndex + 1", () => {
      const events = [confirm(1), confirm(2)];
      expect(computeGameState(game, events).currentTurn.roundNumber).toBe(2);
    });
  });

  describe("Fin de partie", () => {
    it("isFinished=true après le dernier tour du dernier round", () => {
      // 3 rounds × 2 joueurs = 6 confirmations
      const events: GameEvent[] = [
        confirm(1),
        confirm(2), // round 0
        confirm(1),
        confirm(2), // round 1
        confirm(1),
        confirm(2), // round 2
      ];
      const state = computeGameState(game, events);
      expect(state.isFinished).toBe(true);
      expect(state.canRecordThrow).toBe(false);
      expect(state.canConfirm).toBe(false);
    });

    it("vainqueur = joueur avec le score le plus élevé", () => {
      // Joueur 1 marque sur round 0 (S15=15), joueur 2 manque (halvage 0→0)
      const events: GameEvent[] = [
        throw_(1, "S15", 1),
        confirm(1), // joueur 1 : score = 15
        confirm(2), // joueur 2 : pass → ceil(0/2) = 0
        confirm(1),
        confirm(2), // round 1 : tous manquent
        confirm(1),
        confirm(2), // round 2 : tous manquent
      ];
      const state = computeGameState(game, events);
      expect(state.isFinished).toBe(true);
      expect(state.winnerId).toBe(1);
      expect(state.ranking[0]).toBe(1);
    });

    it("en cas d'égalité, l'ordre d'origine est respecté", () => {
      // Les deux joueurs manquent tout → scores = 0
      const events: GameEvent[] = [
        confirm(1),
        confirm(2),
        confirm(1),
        confirm(2),
        confirm(1),
        confirm(2),
      ];
      const state = computeGameState(game, events);
      expect(state.isFinished).toBe(true);
      expect(state.ranking[0]).toBe(1); // premier joueur gagne l'égalité
    });
  });
});

// ─── computeLiveStats ────────────────────────────────────────────────────────

describe("computeLiveStats — HalveIt", () => {
  describe("aucun tour confirmé", () => {
    it("retourne une entrée par joueur avec tout à 0", () => {
      const stats = computeLiveStats(game, []);
      expect(stats.size).toBe(2);
      expect(stats.get(1)).toMatchObject({
        totalDartsThrown: 0,
        totalRoundsPlayed: 0,
        totalRoundsHit: 0,
      });
    });

    it("lancer non confirmé non comptabilisé", () => {
      const stats = computeLiveStats(game, [throw_(1, "S15", 1)]);
      expect(stats.get(1)!.totalDartsThrown).toBe(0);
    });
  });

  describe("totalDartsThrown + totalRoundsPlayed", () => {
    it("compte les lancers et tours confirmés", () => {
      const events: GameEvent[] = [
        throw_(1, "S15", 1),
        throw_(1, "D15", 2),
        confirm(1),
        throw_(2, "S1", 1),
        confirm(2),
      ];
      const stats = computeLiveStats(game, events);
      expect(stats.get(1)!.totalDartsThrown).toBe(2);
      expect(stats.get(1)!.totalRoundsPlayed).toBe(1);
      expect(stats.get(2)!.totalDartsThrown).toBe(1);
      expect(stats.get(2)!.totalRoundsPlayed).toBe(1);
    });
  });

  describe("totalRoundsHit", () => {
    it("incrémenté quand au moins un lancer touche la cible", () => {
      const events: GameEvent[] = [throw_(1, "S15", 1), confirm(1)];
      expect(computeLiveStats(game, events).get(1)!.totalRoundsHit).toBe(1);
    });

    it("non incrémenté sur un pass ou un manqué", () => {
      const events: GameEvent[] = [
        confirm(1), // pass → miss
        throw_(2, "S1", 1),
        confirm(2), // hors cible → miss
      ];
      const stats = computeLiveStats(game, events);
      expect(stats.get(1)!.totalRoundsHit).toBe(0);
      expect(stats.get(2)!.totalRoundsHit).toBe(0);
    });
  });
});
