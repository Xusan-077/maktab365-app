/**
 * Taqdimot JSON'ini tekshirish. Deck tuzilmasi buzilgan bo'lsa (topicId, theme, slides) — xato
 * otiladi. Slayd darajasida esa otilmaydi: noma'lum layout `unknown`, majburiy maydoni yo'q slayd
 * `invalid` bo'lib qoladi va viewer o'rnida ogohlantirish ko'rsatadi.
 */

import { isDemoTheme } from "./theme";
import { LAYOUTS, type Deck, type KnownSlide, type LayoutId, type SlideEntry } from "./types";

type Check = (value: unknown) => boolean;

const text: Check = (value) => typeof value === "string" && value.trim().length > 0;
const optionalText: Check = (value) => value === undefined || typeof value === "string";
const textList: Check = (value) => Array.isArray(value) && value.length > 0 && value.every(text);
const optionalTextList: Check = (value) => value === undefined || textList(value);
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Har layout uchun maydon → tekshiruv. Ro'yxatda yo'q maydonlar e'tiborsiz qoldiriladi. */
const FIELDS: Record<LayoutId, Record<string, Check>> = {
  title: { title: text, kicker: optionalText, subtitle: optionalText },
  definition: { heading: text, term: text, text, note: optionalText },
  formula: {
    heading: text,
    latex: text,
    caption: optionalText,
    legend: (value) =>
      value === undefined ||
      (Array.isArray(value) &&
        value.every((item) => isRecord(item) && text(item.symbol) && text(item.text))),
  },
  example: { heading: text, problem: text, steps: textList, answer: text },
  "image-text": {
    heading: text,
    text,
    bullets: optionalTextList,
    image: (value) =>
      isRecord(value) &&
      text(value.alt) &&
      optionalText(value.src) &&
      optionalText(value.diagram) &&
      (value.fit === undefined || value.fit === "cover" || value.fit === "contain") &&
      (value.labels === undefined ||
        (isRecord(value.labels) && Object.values(value.labels).every(text))),
    imageSide: (value) => value === undefined || value === "left" || value === "right",
  },
  cards: {
    heading: text,
    intro: optionalText,
    cards: (value) =>
      Array.isArray(value) &&
      value.length >= 2 &&
      value.length <= 6 &&
      value.every(
        (item) => isRecord(item) && text(item.title) && text(item.text) && optionalText(item.tag),
      ),
  },
  end: { title: text, summary: textList, next: optionalText },
};

function isLayout(value: string): value is LayoutId {
  return (LAYOUTS as readonly string[]).includes(value);
}

export function parseSlide(raw: unknown): SlideEntry {
  if (!isRecord(raw) || typeof raw.layout !== "string") {
    return { status: "unknown", layout: String(isRecord(raw) ? raw.layout : raw) };
  }
  const layout = raw.layout;
  if (!isLayout(layout)) return { status: "unknown", layout };

  const problems = Object.entries({ ...FIELDS[layout], source: optionalText })
    .filter(([field, check]) => !check(raw[field]))
    .map(([field]) => field);
  if (problems.length > 0) return { status: "invalid", layout, problems };
  return { status: "ok", slide: raw as unknown as KnownSlide };
}

export function parseDeck(raw: unknown): Deck {
  if (!isRecord(raw)) throw new Error("Taqdimot JSON obyekt emas");
  const topicId = raw.topicId;
  if (typeof topicId !== "string" || !topicId.trim()) throw new Error("topicId yo'q");
  if (!isDemoTheme(raw.theme)) throw new Error(`Noma'lum tema: ${String(raw.theme)}`);
  if (!Array.isArray(raw.slides) || raw.slides.length === 0) throw new Error("slides bo'sh");

  const slides = raw.slides.map(parseSlide);
  const firstTitle = slides.find(
    (entry): entry is { status: "ok"; slide: Extract<KnownSlide, { layout: "title" }> } =>
      entry.status === "ok" && entry.slide.layout === "title",
  );
  const explicit = raw.title;
  const title =
    typeof explicit === "string" && explicit ? explicit : (firstTitle?.slide.title ?? topicId);

  return {
    topicId,
    theme: raw.theme,
    title,
    slides,
  };
}
