import { db } from "~/core/db";
import { computeGameState } from "~/core/engine";

export async function undoCommand(gameId: number): Promise<void> {
  await db.transaction("rw", db.games, db.events, async () => {
    const game = await db.games.get(gameId);
    if (!game) return;

    const events = await db.events.where({ gameId }).sortBy("id");
    if (events.length === 0) return;

    const lastEvent = events[events.length - 1];
    await db.events.delete(lastEvent.id);

    // Undoing a winning confirmation un-finishes the game: re-derive winnerId.
    const remaining = events.slice(0, -1);
    const newState = computeGameState(game, remaining);
    await db.games.update(gameId, { winnerId: newState.winnerId });
  });
}
