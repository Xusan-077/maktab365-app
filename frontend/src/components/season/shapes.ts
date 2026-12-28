import type { Season } from "@/lib/season/season";

/** Uchadigan zarra shakllari (24×24): hero effekti, hover va bezaklarda bitta manba. */
export const SHAPES: Record<Season, string> = {
  winter: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z",
  /** O'rik gulining bargi. */
  spring: "M12 22C3 16 3 7 9 3l3 3 3-3c6 4 6 13-3 19z",
  /** Quyosh uchquni. */
  summer: "M12 1l3 8 8 3-8 3-3 8-3-8-8-3 8-3z",
  /** Chinor bargi. */
  autumn: "M12 1l3 6 5-2-1 6 4 3-6 2-1 3-3-1v5h-2v-5l-3 1-1-3-6-2 4-3-1-6 5 2z",
};
