import {
  Colors,
  type Section,
  type SectionId,
  type SegmentNumbers,
  type ThrowCoordinates,
} from "~/core/types";

const blackOrRedNumbers = new Set([20, 18, 13, 10, 2, 3, 7, 8, 14, 12]);

export const Sections: Record<SectionId, Section> = {
  ...Array.from({ length: 20 }, (_, i) => i + 1).reduce(
    (acc, score) => {
      const simpleId: SectionId = `S${score as SegmentNumbers}`;
      const doubleId: SectionId = `D${score as SegmentNumbers}`;
      const tripleId: SectionId = `T${score as SegmentNumbers}`;
      const isBlackOrRed = blackOrRedNumbers.has(score);
      acc[simpleId] = {
        id: simpleId,
        color: isBlackOrRed ? Colors.Black : Colors.Beige,
        score,
      };
      acc[doubleId] = {
        id: doubleId,
        color: isBlackOrRed ? Colors.Red : Colors.Green,
        score: score * 2,
      };
      acc[tripleId] = {
        id: tripleId,
        color: isBlackOrRed ? Colors.Red : Colors.Green,
        score: score * 3,
      };
      return acc;
    },
    {} as Record<Exclude<SectionId, "OUT" | "SB" | "DB">, Section>,
  ),
  OUT: { id: "OUT", color: Colors.Black, score: 0 },
  SB: { id: "SB", color: Colors.Green, score: 25 },
  DB: { id: "DB", color: Colors.Red, score: 50 },
};

export interface DartThrowRecord {
  id: number;
  dartThrow: Section;
  coordinates: ThrowCoordinates;
}
