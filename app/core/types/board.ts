// Vocabulary of the dartboard: where a dart can land and what it is worth.

// prettier-ignore
export type SegmentNumbers = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20

export type SectionId =
  | "OUT"
  | `S${SegmentNumbers}`
  | `D${SegmentNumbers}`
  | `T${SegmentNumbers}`
  | "SB"
  | "DB";

export type ThrowCoordinates = { x: number; y: number };

export enum Colors {
  Beige = "#fae0b7",
  Black = "#121415", // --color-woodsmoke-900
  Gray = "#a0a7ab", // --color-woodsmoke-400
  Green = "#15951f", // --color-green-600
  Red = "#fd201d", // --color-red-600
}

export type Section = {
  id: SectionId;
  color: Colors;
  score: number;
};
