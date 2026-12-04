import { hashString } from "@/lib/pdf/cover-theme";

/**
 * O'yin kartalari va filtrlarida fan rangi: `data-subject-tone="<0…8>"` → `var(--subject*)`
 * (`globals.css`). Ma'lum fanlar qo'lda (yonma-yon fanlar ajralib tursin), noma'lumi — slug xeshi.
 */
export const SUBJECT_TONES = 9;

const KNOWN: Record<string, number> = {
  matematika: 0,
  algebra: 1,
  geometriya: 6,
  informatika: 7,
  fizika: 2,
  chizmachilik: 3,
  kimyo: 3,
  biologiya: 4,
  geografiya: 7,
  "tabiiy-fan": 4,
  tarix: 6,
  texnologiya: 2,
  "jismoniy-tarbiya": 4,
  musiqa: 8,
  "tasviriy-san-at": 5,
  "ona-tili": 5,
  adabiyot: 8,
  "ingliz-tili": 8,
  "rus-tili": 1,
};

/** Fansiz (erkin) mavzu — `0` (brend ko'k). */
export function subjectTone(slug: string | null | undefined): number {
  if (!slug) return 0;
  return KNOWN[slug] ?? hashString(slug) % SUBJECT_TONES;
}
