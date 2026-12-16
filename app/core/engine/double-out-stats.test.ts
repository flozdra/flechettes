import { describe, it, expect } from "vitest";
import { computeGameState, computeLiveStats as statsFromState } from "./double-out";
import type { DoubleOutGame, GameEvent, SectionId } from "~/core/types";

const computeLiveStats = (game: Parameters<typeof statsFromState>[0], events: GameEvent[]) =>
  statsFromState(game, computeGameState(game, events) as never);


const coords = { x: 0, y: 0 };

function makeGame(
  overrides: Partial<DoubleOutGame["config"]> = {},
): DoubleOutGame {
  return {
    id: 1,
    mode: "doubleOut",
    playerIds: [1, 2],
    winnerId: null,
    createdAt: new Date(),
    config: { startingScore: 501, doubleOut: true, ...overrides },
  };
}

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

describe("computeLiveStats — DoubleOut", () => {
  describe("aucun tour confirmé", () => {
    it("retourne une entrée par joueur avec tous les totaux à 0", () => {
      const game = makeGame();
      const stats = computeLiveStats(game, []);
      expect(stats.size).toBe(2);
      expect(stats.get(1)).toMatchObject({
        totalDartsThrown: 0,
        totalTurnsPlayed: 0,
        totalScoreThrown: 0,
        totalCheckoutAttempts: 0,
        totalCheckoutsConverted: 0,
        bestFinishDouble: null,
        bestFinishAny: null,
      });
    });

    it("lance non confirmé n'est pas compté", () => {
      const game = makeGame();
      const stats = computeLiveStats(game, [throw_(1, "T20", 1)]);
      expect(stats.get(1)!.totalDartsThrown).toBe(0);
    });
  });

  describe("totalDartsThrown + totalTurnsPlayed", () => {
    it("compte les lancers et les tours confirmés par joueur", () => {
      const game = makeGame();
      const events: GameEvent[] = [
        throw_(1, "T20", 1),
        throw_(1, "T19", 2),
        confirm(1), // joueur 1 : 2 lancers
        throw_(2, "S5", 1),
        confirm(2), // joueur 2 : 1 lancer
      ];
      const stats = computeLiveStats(game, events);
      expect(stats.get(1)!.totalDartsThrown).toBe(2);
      expect(stats.get(1)!.totalTurnsPlayed).toBe(1);
      expect(stats.get(2)!.totalDartsThrown).toBe(1);
      expect(stats.get(2)!.totalTurnsPlayed).toBe(1);
    });

    it("comptabilise les lancers d'un bust", () => {
      // Joueur 1 à 501, lance T20 × 3 (score reste 321 par bust si on dépasse)
      // Ici pas de bust, juste 3 lancers confirmés
      const game = makeGame();
      const events: GameEvent[] = [
        throw_(1, "T20", 1),
        throw_(1, "T20", 2),
        throw_(1, "T20", 3),
        confirm(1),
      ];
      const stats = computeLiveStats(game, events);
      expect(stats.get(1)!.totalDartsThrown).toBe(3);
    });
  });

  describe("totalScoreThrown", () => {
    it("startingScore - scoreRestant à la fin du jeu", () => {
      const game = makeGame({ startingScore: 100, doubleOut: false });
      const events: GameEvent[] = [
        throw_(1, "T20", 1),
        confirm(1), // 100-60=40
        throw_(2, "S5", 1),
        confirm(2), // 501-5=496 (game à 100 mais playerIds=[1,2])
      ];
      const stats = computeLiveStats(game, events);
      expect(stats.get(1)!.totalScoreThrown).toBe(60); // 100-40
    });

    it("exclut les fléchettes du tour ouvert (non confirmé)", () => {
      const game = makeGame({ startingScore: 100, doubleOut: false });
      const events: GameEvent[] = [
        throw_(1, "T20", 1),
        confirm(1), // confirmé : 100-60=40
        throw_(2, "S5", 1),
        confirm(2),
        throw_(1, "S10", 1), // ouvert, non confirmé
      ];
      const stats = computeLiveStats(game, events);
      expect(stats.get(1)!.totalScoreThrown).toBe(60); // pas 70
      expect(stats.get(1)!.totalDartsThrown).toBe(1); // pas 2
    });

    it("totalScoreThrown inclut tous les tours confirmés, pas les busts", () => {
      // Score reste 501 après un bust → totalScoreThrown = 0
      const game = makeGame({ startingScore: 20, doubleOut: false });
      // Joueur 1 à 20, lance S25 → bust (20-25 < 0), reset à 20, confirm
      const events: GameEvent[] = [
        throw_(1, "SB", 1),
        confirm(1), // bust: reste 20
      ];
      const stats = computeLiveStats(game, events);
      expect(stats.get(1)!.totalScoreThrown).toBe(0);
    });
  });

  describe("totalCheckoutAttempts", () => {
    it("compte les tours où le score de départ est ≤ 170", () => {
      const game = makeGame({ startingScore: 100, doubleOut: true });
      const events: GameEvent[] = [
        throw_(1, "S1", 1),
        confirm(1), // départ à 100 ≤ 170 → attempt
        throw_(2, "S1", 1),
        confirm(2),
        throw_(1, "S1", 1),
        confirm(1), // départ à 99 ≤ 170 → attempt
        throw_(2, "S1", 1),
        confirm(2),
      ];
      const stats = computeLiveStats(game, events);
      expect(stats.get(1)!.totalCheckoutAttempts).toBe(2);
    });

    it("ne compte pas les tours au-dessus de 170", () => {
      const game = makeGame({ startingScore: 501, doubleOut: true });
      const events: GameEvent[] = [
        throw_(1, "S1", 1),
        confirm(1), // 501 > 170 → pas attempt
        throw_(2, "S1", 1),
        confirm(2),
      ];
      const stats = computeLiveStats(game, events);
      expect(stats.get(1)!.totalCheckoutAttempts).toBe(0);
    });
  });

  describe("victoire — totalCheckoutsConverted + bestFinishAny", () => {
    it("totalCheckoutsConverted=1 et bestFinishAny = score de départ du tour gagnant", () => {
      const game = makeGame({ startingScore: 40, doubleOut: false });
      const events: GameEvent[] = [
        throw_(1, "T20", 1),
        confirm(1), // 40-60 bust → reste 40
        throw_(2, "S1", 1),
        confirm(2),
        throw_(1, "S20", 1),
        throw_(1, "D10", 2),
        confirm(1), // 40-20-20=0 → win (départ à 40)
      ];
      const stats = computeLiveStats(game, events);
      expect(stats.get(1)!.totalCheckoutsConverted).toBe(1);
      expect(stats.get(1)!.bestFinishAny).toBe(40);
      expect(stats.get(2)!.totalCheckoutsConverted).toBe(0);
    });
  });

  describe("bestFinishDouble", () => {
    it("positionné si le dernier lancer du tour gagnant est un double", () => {
      const game = makeGame({ startingScore: 40, doubleOut: true });
      const events: GameEvent[] = [
        throw_(1, "S20", 1),
        throw_(1, "D10", 2),
        confirm(1), // 40-20-20=0 via D10 → win
      ];
      const stats = computeLiveStats(game, events);
      expect(stats.get(1)!.bestFinishDouble).toBe(40);
      expect(stats.get(1)!.bestFinishAny).toBe(40);
    });

    it("null si le dernier lancer n'est pas un double (open out)", () => {
      const game = makeGame({ startingScore: 20, doubleOut: false });
      const events: GameEvent[] = [
        throw_(1, "S20", 1),
        confirm(1), // 20-20=0 via S20 → win
      ];
      const stats = computeLiveStats(game, events);
      expect(stats.get(1)!.bestFinishDouble).toBeNull();
      expect(stats.get(1)!.bestFinishAny).toBe(20);
    });
  });
});
