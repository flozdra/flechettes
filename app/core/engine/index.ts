import type { BaseGameState, Game, GameEvent } from "~/core/types";
import * as doubleOut from "./double-out";
import * as halveIt from "./halve-it";
import * as cricket from "./cricket";

/**
 * Mode-agnostic entry point, for code that only needs what every mode shares
 * (commands, migration). Code that knows its mode uses that mode's engine
 * directly and gets its precise state type.
 */
export function computeGameState(
  game: Game,
  events: GameEvent[],
): BaseGameState {
  switch (game.mode) {
    case "doubleOut":
      return doubleOut.computeGameState(game, events);
    case "cricket":
      return cricket.computeGameState(game, events);
    case "halveIt":
      return halveIt.computeGameState(game, events);
  }
}
