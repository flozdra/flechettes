import type { CricketGame, HalveItGame } from "~/core/types";

/** Default cricket targets, from the first to the last displayed. */
export const DEFAULT_CRICKET_TARGETS: CricketGame["config"]["targets"] = [
  { name: "bull", sectionIds: ["SB", "DB"] },
  { name: "20", sectionIds: ["S20", "D20", "T20"] },
  { name: "19", sectionIds: ["S19", "D19", "T19"] },
  { name: "18", sectionIds: ["S18", "D18", "T18"] },
  { name: "17", sectionIds: ["S17", "D17", "T17"] },
  { name: "16", sectionIds: ["S16", "D16", "T16"] },
  { name: "15", sectionIds: ["S15", "D15", "T15"] },
];

/** Default Halve It round sequence. */
export const DEFAULT_HALVE_IT_SEQUENCE: HalveItGame["config"]["targetSequence"] = [
  { name: "Numéro 15", sectionIds: ["S15", "D15", "T15"] },
  { name: "Numéro 16", sectionIds: ["S16", "D16", "T16"] },
  // prettier-ignore
  { name: "N'importe quel double", sectionIds: ["D1", "D2", "D3", "D4", "D5", "D6", "D7", "D8", "D9", "D10", "D11", "D12", "D13", "D14", "D15", "D16", "D17", "D18", "D19", "D20", "DB"] },
  { name: "Numéro 17", sectionIds: ["S17", "D17", "T17"] },
  { name: "Numéro 18", sectionIds: ["S18", "D18", "T18"] },
  // prettier-ignore
  { name: "N'importe quel triple", sectionIds: ["T1", "T2", "T3", "T4", "T5", "T6", "T7", "T8", "T9", "T10", "T11", "T12", "T13", "T14", "T15", "T16", "T17", "T18", "T19", "T20"] },
  { name: "Numéro 19", sectionIds: ["S19", "D19", "T19"] },
  { name: "Numéro 20", sectionIds: ["S20", "D20", "T20"] },
  { name: "Bullseye", sectionIds: ["SB", "DB"] },
];
