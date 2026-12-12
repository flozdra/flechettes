import { db } from "~/core/db";
import { computeGameState } from "~/core/engine";
import type { TurnConfirmedEvent } from "~/core/types";

export async function confirmTurnCommand(gameId: number): Promise<void> {
  await db.transaction("rw", db.games, db.events, async () => {
    const game = await db.games.get(gameId);
    if (!game) return;

    const events = await db.events.where({ gameId }).sortBy("id");
    const state = computeGameState(game, events);
    if (!state.canConfirm) return;

    const event: Omit<TurnConfirmedEvent, "id"> = {
      gameId,
      type: "turnConfirmed",
      createdAt: new Date(),
    };
    await db.events.add(event as TurnConfirmedEvent);

    // winnerId is derived from the event log; keep the Game row in sync.
    const { winnerId } = computeGameState(game, [
      ...events,
      event as TurnConfirmedEvent,
    ]);
    await db.games.update(gameId, { winnerId });
  });
}
