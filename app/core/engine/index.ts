import type {
  BaseGameState,
  CricketGame,
  CricketGameState,
  CricketGameStats,
  DoubleOutGame,
  DoubleOutGameState,
  DoubleOutGameStats,
  Game,
  GameEvent,
  HalveItGame,
  HalveItGameState,
  HalveItGameStats,
} from "~/core/types";
import * as doubleOut from "./double-out";
import * as halveIt from "./halve-it";
import * as cricket from "./cricket";

type Engine<G extends Game, State, Stats> = {
  computeGameState(game: G, events: GameEvent[]): State;
  computeLiveStats(game: G, events: GameEvent[]): Map<number, Stats>;
};

/** One engine per game mode: the only place that maps a mode to its rules. */
const engines: {
  doubleOut: Engine<DoubleOutGame, DoubleOutGameState, DoubleOutGameStats>;
  cricket: Engine<CricketGame, CricketGameState, CricketGameStats>;
  halveIt: Engine<HalveItGame, HalveItGameState, HalveItGameStats>;
} = {
  doubleOut: doubleOut,
  cricket,
  halveIt: halveIt,
};

export function computeGameState<G extends Game>(
  game: G,
  events: GameEvent[],
): ReturnType<(typeof engines)[G["mode"]]["computeGameState"]> {
  const engine = engines[game.mode] as Engine<Game, unknown, unknown>;
  return engine.computeGameState(game, events) as ReturnType<
    (typeof engines)[G["mode"]]["computeGameState"]
  >;
}

export function computeLiveStats<G extends Game>(
  game: G,
  events: GameEvent[],
): ReturnType<(typeof engines)[G["mode"]]["computeLiveStats"]> {
  const engine = engines[game.mode] as Engine<Game, unknown, unknown>;
  return engine.computeLiveStats(game, events) as ReturnType<
    (typeof engines)[G["mode"]]["computeLiveStats"]
  >;
}

export type {
  BaseGameState,
  DoubleOutGameState,
  DoubleOutGameStats,
  HalveItGameState,
  HalveItGameStats,
  CricketGameState,
  CricketGameStats,
};
