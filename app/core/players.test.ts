import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach } from "vitest";
import { db } from "~/core/db";
import { archivePlayer, findOrCreatePlayer, restorePlayer } from "./players";
import type { DoubleOutGame } from "~/core/types";

beforeEach(async () => {
  await db.players.clear();
  await db.games.clear();
});

describe("findOrCreatePlayer", () => {
  it("crée un joueur puis le réutilise par nom", async () => {
    const a = await findOrCreatePlayer("Flo");
    const b = await findOrCreatePlayer("Flo");
    expect(b).toBe(a);
    expect(await db.players.count()).toBe(1);
  });

  it("restaure un joueur archivé au lieu de le dupliquer", async () => {
    const id = await findOrCreatePlayer("Flo");
    await archivePlayer(id);

    const again = await findOrCreatePlayer("Flo");

    expect(again).toBe(id);
    expect(await db.players.count()).toBe(1);
    expect((await db.players.get(id))!.archivedAt).toBeUndefined();
  });
});

describe("archivePlayer / restorePlayer", () => {
  it("archive sans supprimer la ligne", async () => {
    const id = await findOrCreatePlayer("Flo");
    await archivePlayer(id);
    const player = await db.players.get(id);
    expect(player).toBeDefined();
    expect(player!.archivedAt).toBeInstanceOf(Date);
  });

  it("restaure un joueur archivé", async () => {
    const id = await findOrCreatePlayer("Flo");
    await archivePlayer(id);
    await restorePlayer(id);
    expect((await db.players.get(id))!.archivedAt).toBeUndefined();
  });
});

describe("index games.playerIds", () => {
  it("retrouve les parties d'un joueur", async () => {
    const game = (playerIds: number[]) =>
      ({
        mode: "501",
        playerIds,
        winnerId: null,
        createdAt: new Date(),
        config: { startingScore: 501, doubleOut: true },
      }) as Omit<DoubleOutGame, "id">;
    await db.games.add(game([1, 2]));
    await db.games.add(game([2, 3]));

    expect(await db.games.where("playerIds").equals(2).count()).toBe(2);
    expect(await db.games.where("playerIds").equals(1).count()).toBe(1);
    expect(await db.games.where("playerIds").equals(9).count()).toBe(0);
  });
});
