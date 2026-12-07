import { ApiError } from "@/lib/api/types";
import type { DeckMode } from "./design";
import { validateDeck, type DeckErrors, type DeckSlide } from "./schema";

export type DraftAnalysis =
  | { status: "empty" }
  | { status: "parse_error" }
  | { status: "invalid"; errors: DeckErrors; slides: unknown; meta: DeckMeta }
  | { status: "ok"; slides: DeckSlide[]; meta: DeckMeta };

/** JSON'dagi `subject/grade/topic` (forma maydonlarini oldindan to'ldirish uchun). */
export interface DeckMeta {
  subject?: string;
  grade?: number;
  topic?: string;
}

const readMeta = (raw: unknown): DeckMeta => {
  if (raw === null || typeof raw !== "object") return {};
  const { subject, grade, topic } = raw as Record<string, unknown>;
  return {
    subject: typeof subject === "string" ? subject : undefined,
    grade: typeof grade === "number" && Number.isInteger(grade) ? grade : undefined,
    topic: typeof topic === "string" ? topic : undefined,
  };
};

/**
 * Matn → JSON → zod. Bo'sh matn — `empty`; noto'g'ri JSON — `parse_error`.
 * `design` rejimida (yangi type'lar) brauzer faqat JSON'ni o'qiydi: qoidalar serverda
 * («Tekshirish», saqlash va ko'rish).
 */
export function analyzeDraft(text: string, mode: DeckMode = "legacy"): DraftAnalysis {
  if (!text.trim()) return { status: "empty" };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { status: "parse_error" };
  }
  const meta = readMeta(raw);
  if (mode === "design") {
    const list = (raw as { slides?: unknown } | null)?.slides;
    if (raw === null || typeof raw !== "object" || Array.isArray(raw))
      return { status: "invalid", errors: { deck: ["invalid_type"] }, slides: [], meta };
    if (!Array.isArray(list))
      return {
        status: "invalid",
        errors: { slides: [list === undefined ? "required" : "invalid_type"] },
        slides: [],
        meta,
      };
    return { status: "ok", slides: list as DeckSlide[], meta };
  }
  const { slides, errors } = validateDeck(raw);
  if (Object.keys(errors).length > 0) {
    const list =
      raw !== null && typeof raw === "object" ? (raw as { slides?: unknown }).slides : [];
    return { status: "invalid", errors, slides: list, meta };
  }
  return { status: "ok", slides, meta };
}

/** Backend 400 `details` (`{path: [kod]}`) → xatolar lug'ati (faqat `slides…`/`deck` yo'llari). */
export function deckErrorsFrom(error: unknown): DeckErrors | null {
  if (!(error instanceof ApiError) || error.status !== 400 || !error.details) return null;
  const entries = Object.entries(error.details).filter(
    ([path]) => path === "deck" || path === "slides" || path.startsWith("slides."),
  );
  return entries.length > 0 ? Object.fromEntries(entries) : null;
}

/** Saqlangan taqdimotni tahrirlash uchun JSON matni. */
export const draftTextFrom = (deck: {
  subject: string;
  grade: number;
  topic: string;
  slides: unknown;
}) =>
  JSON.stringify(
    { subject: deck.subject, grade: deck.grade, topic: deck.topic, slides: deck.slides },
    null,
    2,
  );
