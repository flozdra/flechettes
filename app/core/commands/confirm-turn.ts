import { db } from "~/core/db";
import { computeGameState } from "~/core/engine";

export async function confirmTurnCommand(gameId: number): Promise<void> {
  await db.transaction("rw", db.games, db.events, async () => {
    const game = await db.games.get(gameId);
    if (!game) return;

    const events = await db.events.where({ gameId }).sortBy("id");
    const state = computeGameState(game, events);
    if (!state.canConfirm) return;

    await db.events.add({
      gameId,
      type: "turn_confirmed",
      createdAt: new Date(),
      payload: { playerId: state.currentPlayerId },
    });

    // winnerId is derived from the event log; keep the Game row in sync.
    const allEvents = await db.events.where({ gameId }).sortBy("id");
    const newState = computeGameState(game, allEvents);
    await db.games.update(gameId, { winnerId: newState.winnerId });
  });
}
