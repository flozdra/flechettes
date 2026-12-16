import { describe, it, expect } from "vitest";
import { buildLegacyEvents, parseLegacyGame } from "./legacy";

const rec = (id: string, n = 0) => ({
  id: n,
  dartThrow: { id, color: "#000", score: 0 },
  coordinates: { x: 1, y: 2 },
});

describe("parseLegacyGame", () => {
  it("parse une partie double-out v2", () => {
    const result = parseLegacyGame("double-out-1", {
      id: "double-out-1",
      createdAt: 1700000000000,
      initialScore: 501,
      endWithDouble: true,
      players: ["Flo", "Max"],
      throws: [[rec("S20")], []],
      version: 2,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.draft.mode).toBe("doubleOut");
    expect(result.draft.config).toEqual({ startingScore: 501, doubleOut: true });
    expect(result.draft.playerNames).toEqual(["Flo", "Max"]);
  });

  it("parse une partie double-out v1 (joueurs en objets, round)", () => {
    const result = parseLegacyGame("double-out-2", {
      id: "double-out-2",
      createdAt: 1700000000000,
      score: 301,
      round: 1,
      currentPlayerIndex: 1,
      winnerIndex: null,
      players: [
        { name: "A", score: 0, throws: [[rec("S1")]] },
        { name: "B", score: 0, throws: [[rec("T20")]] },
      ],
      version: 1,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.draft.mode).toBe("doubleOut");
    expect(result.draft.config).toEqual({ startingScore: 301, doubleOut: false });
    expect(result.draft.turns.map((t) => t.map((x) => x.sectionId))).toEqual([
      ["S1"],
      ["T20"],
    ]);
  });

  it("ignore la position factice de l'ancienne grille de boutons", () => {
    const result = parseLegacyGame("double-out-1", {
      id: "double-out-1",
      createdAt: 1700000000000,
      initialScore: 501,
      endWithDouble: true,
      players: ["Flo", "Max"],
      throws: [[{ ...rec("S20"), coordinates: { x: -100, y: -100 } }, rec("S5")]],
      version: 2,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.draft.turns[0][0].coordinates).toBeUndefined();
    expect(result.draft.turns[0][1].coordinates).toBeDefined();
  });

  it("rejette une section inconnue", () => {
    const result = parseLegacyGame("cricket-3", {
      createdAt: 1,
      players: ["A"],
      throws: [[rec("X99")]],
    });
    expect(result.ok).toBe(false);
  });

  it("rejette des noms de joueurs en double", () => {
    const result = parseLegacyGame("cricket-4", {
      createdAt: 1,
      players: ["A", "A"],
      throws: [[]],
    });
    expect(result.ok).toBe(false);
  });

  it("rejette une clé inconnue", () => {
    expect(parseLegacyGame("autre-5", { createdAt: 1, players: ["A"] }).ok).toBe(false);
  });
});

describe("buildLegacyEvents", () => {
  const base = { createdAt: new Date(0), mode: "doubleOut" as const, config: { startingScore: 501, doubleOut: false } };

  it("confirme tous les tours sauf le dernier ouvert", () => {
    const { events, winnerId } = buildLegacyEvents(
      {
        ...base,
        legacyKey: "double-out-1",
        playerNames: ["A", "B"],
        turns: [[{ sectionId: "S1", coordinates: { x: 0, y: 0 } }], [{ sectionId: "S2", coordinates: { x: 0, y: 0 } }]],
      },
      [10, 20],
    );
    expect(events.map((e) => e.type)).toEqual([
      "throwRecorded",
      "turnConfirmed",
      "throwRecorded",
    ]);
    expect(winnerId).toBeNull();
  });

  it("ne crée aucun événement pour un dernier tour vide", () => {
    const { events } = buildLegacyEvents(
      {
        ...base,
        legacyKey: "double-out-1",
        playerNames: ["A"],
        turns: [[{ sectionId: "S1", coordinates: { x: 0, y: 0 } }], []],
      },
      [10],
    );
    expect(events.map((e) => e.type)).toEqual(["throwRecorded", "turnConfirmed"]);
  });

  it("confirme le dernier tour et désigne le gagnant si la partie est terminée", () => {
    // Cricket à un joueur : 3 × chaque cible ferme toutes les cibles.
    const cricketTurns = [
      ["S15", "S15", "S15"],
      ["S16", "S16", "S16"],
      ["S17", "S17", "S17"],
      ["S18", "S18", "S18"],
      ["S19", "S19", "S19"],
      ["S20", "S20", "S20"],
      ["SB", "SB", "SB"],
    ].map((ids) => ids.map((id) => ({ sectionId: id as "S15", coordinates: { x: 0, y: 0 } })));

    const { events, winnerId } = buildLegacyEvents(
      {
        createdAt: new Date(0),
        mode: "cricket",
        config: { targets: [] },
        legacyKey: "cricket-1",
        playerNames: ["A"],
        turns: cricketTurns,
      },
      [7],
    );
    expect(events[events.length - 1].type).toBe("turnConfirmed");
    expect(winnerId).toBe(7);
  });
});
