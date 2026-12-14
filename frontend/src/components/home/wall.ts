import type { PdfBook } from "@/lib/pdf-books/api";

/** Devor uzilmay aylanishi uchun eng kam va eng ko'p muqova soni. */
const MIN_CARDS = 14;
const MAX_CARDS = 18;

/** Qo'shni kartalar orasidagi burchak (gradus). */
const STEP = 16;
/** Devor radiusi (karta eni birligida). */
const RADIUS = 4.2;
/** Shu burchakdan narigisi ekrandan tashqarida. */
const VISIBLE = 70;

export interface WallBook {
  id: string;
  slug: string;
  grade: number;
  subjectTitle: PdfBook["subject_title"];
  group: PdfBook["subject_group"];
  cover: PdfBook["cover"];
  coverSmall: PdfBook["cover_small"];
}

/**
 * Devordagi muqovalar: rasmlilari birinchi, sinflar aralash (har sinfdan navbat bilan); kitob kam
 * bo'lsa ro'yxat takrorlanadi.
 */
export function wallBooks(books: readonly PdfBook[]): WallBook[] {
  const seen = new Map<string, number>();
  const ranked = books
    .map((book) => {
      const key = `${book.grade}:${Boolean(book.cover)}`;
      const turn = seen.get(key) ?? 0;
      seen.set(key, turn + 1);
      return { book, turn };
    })
    .sort((a, b) => Number(!!b.book.cover) - Number(!!a.book.cover) || a.turn - b.turn)
    .slice(0, MAX_CARDS)
    .map(({ book }) => ({
      id: book.id,
      slug: book.slug,
      grade: book.grade,
      subjectTitle: book.subject_title,
      group: book.subject_group,
      cover: book.cover,
      coverSmall: book.cover_small,
    }));
  if (ranked.length === 0) return [];
  const length = Math.max(MIN_CARDS, ranked.length);
  return Array.from({ length }, (_, index) => ranked[index % ranked.length]!);
}

/** Kartaning markazdan uzoqligi (kartalarda), aylana bo'ylab: `[-count/2, count/2)`. */
export function wallOffset(index: number, position: number, count: number): number {
  const half = count / 2;
  return ((((index - position + half) % count) + count) % count) - half;
}

/** Egri devordagi o'rin: chetdagi kartalar tomoshabinga yaqin va markazga qaragan. */
export function wallStyle(offset: number): { transform: string; visibility: "visible" | "hidden" } {
  const angle = offset * STEP;
  const radians = (angle * Math.PI) / 180;
  const x = RADIUS * Math.sin(radians);
  const z = RADIUS * (1 - Math.cos(radians));
  const card = (value: number) => `calc(var(--card) * ${value.toFixed(3)})`;
  return {
    transform: `translate3d(${card(x)}, 0, ${card(z)}) rotateY(${(-angle).toFixed(2)}deg)`,
    visibility: Math.abs(angle) > VISIBLE ? "hidden" : "visible",
  };
}
