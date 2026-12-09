import { db } from "~/core/db";
import { computeGameState } from "~/core/engine";
import type { SectionId, ThrowCoordinates } from "~/core/types";

export async function recordThrowCommand(
  gameId: number,
  sectionId: SectionId,
  coordinates: ThrowCoordinates,
): Promise<void> {
  await db.transaction("rw", db.games, db.events, async () => {
    const game = await db.games.get(gameId);
    if (!game) return;
    const events = await db.events.where({ gameId }).sortBy("id");
    const state = computeGameState(game, events);

    if (!state.canRecordThrow) return;

    const throwIndex = (state.currentTurn.throws.length + 1) as 1 | 2 | 3;

    await db.events.add({
      gameId,
      type: "throw_recorded",
      createdAt: new Date(),
      payload: {
        playerId: state.currentPlayerId,
        sectionId,
        coordinates,
        throwIndex,
      },
    });
  });
}
