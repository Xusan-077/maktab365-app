import type { PdfBook } from "@/lib/pdf-books/api";

/** Devor uzilmay aylanishi uchun eng kam muqova soni. */
const MIN_CARDS = 14;

/** Qo'shni kartalar orasidagi burchak (gradus). */
export const STEP = 16;
/** Devor radiusi (karta eni birligida). */
export const RADIUS = 4.2;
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
 * Devordagi muqovalar: tanlangan kitoblar, berilgan tartibda
 * (`slugs` — `HERO_BOOK_SLUGS`); serverda topilmaganlari tashlanadi, kam bo'lsa ro'yxat takrorlanadi.
 */
export function wallBooks(books: readonly PdfBook[], slugs: readonly string[]): WallBook[] {
  const bySlug = new Map(books.map((book) => [book.slug, book]));
  const ranked = slugs.flatMap((slug) => {
    const book = bySlug.get(slug);
    if (!book) return [];
    return [
      {
        id: book.id,
        slug: book.slug,
        grade: book.grade,
        subjectTitle: book.subject_title,
        group: book.subject_group,
        cover: book.cover,
        coverSmall: book.cover_small,
      },
    ];
  });
  if (ranked.length === 0) return [];
  const length = Math.max(MIN_CARDS, ranked.length);
  return Array.from({ length }, (_, index) => ranked[index % ranked.length]!);
}

export interface CardStyle {
  transform: string;
  visibility: "visible" | "hidden";
  opacity: string;
}

/** Kartaning markazdan uzoqligi (kartalarda), aylana bo'ylab: `[-count/2, count/2)`. */
export function wallOffset(index: number, position: number, count: number): number {
  const half = count / 2;
  return ((((index - position + half) % count) + count) % count) - half;
}

/** Egri devordagi o'rin: chetdagi kartalar tomoshabinga yaqin va markazga qaragan. */
export function wallStyle(offset: number): CardStyle {
  const angle = offset * STEP;
  const radians = (angle * Math.PI) / 180;
  const x = RADIUS * Math.sin(radians);
  const z = RADIUS * (1 - Math.cos(radians));
  const card = (value: number) => `calc(var(--card) * ${value.toFixed(3)})`;
  return {
    transform: `translate3d(${card(x)}, 0, ${card(z)}) rotateY(${(-angle).toFixed(2)}deg)`,
    visibility: Math.abs(angle) > VISIBLE ? "hidden" : "visible",
    opacity: "1",
  };
}
