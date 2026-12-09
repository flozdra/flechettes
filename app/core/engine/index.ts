import type {
  BaseGameState,
  CricketGameState,
  CricketGameStats,
  DoubleOutGameState,
  DoubleOutGameStats,
  Game,
  GameEvent,
  HalveItGameState,
  HalveItGameStats,
} from "~/core/types";
import * as doubleOut from "./double-out";
import * as halveIt from "./halve-it";
import * as cricket from "./cricket";

type GameStateMap = {
  "501": DoubleOutGameState;
  "301": DoubleOutGameState;
  cricket: CricketGameState;
  halve_it: HalveItGameState;
};

type GameStatsMap = {
  "501": Map<number, DoubleOutGameStats>;
  "301": Map<number, DoubleOutGameStats>;
  cricket: Map<number, CricketGameStats>;
  halve_it: Map<number, HalveItGameStats>;
};

export function computeGameState<G extends Game>(
  game: G,
  events: GameEvent[],
): GameStateMap[G["mode"]] {
  switch (game.mode) {
    case "501":
    case "301":
      return doubleOut.computeGameState(
        game,
        events,
      ) as GameStateMap[G["mode"]];
    case "halve_it":
      return halveIt.computeGameState(game, events) as GameStateMap[G["mode"]];
    case "cricket":
      return cricket.computeGameState(game, events) as GameStateMap[G["mode"]];
  }
}

export function computeLiveStats<G extends Game>(
  game: G,
  events: GameEvent[],
): GameStatsMap[G["mode"]] {
  switch (game.mode) {
    case "501":
    case "301":
      return doubleOut.computeLiveStats(
        game,
        events,
      ) as GameStatsMap[G["mode"]];
    case "halve_it":
      return halveIt.computeLiveStats(game, events) as GameStatsMap[G["mode"]];
    case "cricket":
      return cricket.computeLiveStats(game, events) as GameStatsMap[G["mode"]];
  }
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
