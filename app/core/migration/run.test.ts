import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach } from "vitest";
import { db } from "~/core/db";
import { migrateLegacyGames, countPendingLegacyGames } from "./run";

// Minimal in-memory localStorage for the node test environment.
const store = new Map<string, string>();
Object.assign(globalThis, { localStorage: {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => store.set(k, String(v)),
  removeItem: (k: string) => store.delete(k),
  get length() {
    return store.size;
  },
  key: (i: number) => [...store.keys()][i] ?? null,
  clear: () => store.clear(),
} });

const legacyCricket = {
  id: "cricket-100",
  createdAt: 1700000000000,
  players: ["Flo", "Max"],
  throws: [[{ id: 0, dartThrow: { id: "S20" }, coordinates: { x: 1, y: 1 } }], []],
  version: 2,
};

beforeEach(async () => {
  store.clear();
  await db.events.clear();
  await db.games.clear();
  await db.players.clear();
});

describe("migrateLegacyGames", () => {
  it("migre les parties et crée les joueurs, sans doublon au second passage", async () => {
    store.set("cricket-100", JSON.stringify(legacyCricket));
    store.set("settings", "{}"); // ignored: not a game key

    expect(await countPendingLegacyGames()).toBe(1);

    const first = await migrateLegacyGames();
    expect(first.migrated).toBe(1);
    expect(await db.games.count()).toBe(1);
    expect(await db.players.count()).toBe(2);

    const second = await migrateLegacyGames();
    expect(second.migrated).toBe(0);
    expect(second.alreadyMigrated).toBe(1);
    expect(await db.games.count()).toBe(1);
    expect(await countPendingLegacyGames()).toBe(0);
  });

  it("reporte les parties invalides sans bloquer les autres", async () => {
    store.set("cricket-100", JSON.stringify(legacyCricket));
    store.set("halve-it-1", "{not json");

    const report = await migrateLegacyGames();
    expect(report.migrated).toBe(1);
    expect(report.skipped.map((s) => s.key)).toEqual(["halve-it-1"]);
  });

  it("réutilise les joueurs déjà présents par nom", async () => {
    await db.players.add({ name: "Flo", createdAt: new Date() });
    store.set("cricket-100", JSON.stringify(legacyCricket));

    await migrateLegacyGames();
    expect(await db.players.count()).toBe(2);
  });
});
