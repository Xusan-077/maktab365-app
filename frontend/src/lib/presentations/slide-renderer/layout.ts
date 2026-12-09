/**
 * Slayd elementlari maketi: har slayd turi nomli elementlardan iborat (sarlavha, matn, ro'yxat…),
 * har elementning joyi (slayd o'lchamiga nisbatan foizda) va matn uslubi shablonda saqlanadi
 * (`PptxTemplate.slide_layouts`); mavzu JSON'i faqat matnni beradi. Saqlangan maket bo'lmasa
 * — `ELEMENT_DEFS` dagi standart. Server shaklni `deck/layouts.py` da tekshiradi.
 */

import { DEFAULT_TITLES, ENDING_TITLE, toSupported, type AnySlide } from "./slides";
import type { SlideColors } from "./theme";

/** Sahna eni (px): `fontSize` slayd eniga nisbatan foizda saqlanadi. */
export const STAGE_PX = 1920;

export type TextAlign = "left" | "center" | "right";
export type ColorRole = "heading" | "text" | "accentText" | "muted";

export interface ElementStyle {
  fontFamily?: string;
  /** Slayd eniga nisbatan foiz (4 ≈ 77 px 1920 sahnada). */
  fontSize?: number;
  color?: string;
  fontWeight?: number;
  fontStyle?: "normal" | "italic";
  textAlign?: TextAlign;
  lineHeight?: number;
  /** Sig'masa shrift kichrayadi (standart — yoqiq). */
  autoFit?: boolean;
}

export interface ElementLayout {
  x: number;
  y: number;
  w: number;
  h: number;
  visible: boolean;
  style?: ElementStyle;
}

export type SlideLayouts = Record<string, Record<string, ElementLayout>>;

/** Karta/ustun/qadam: qalin sarlavha + matn (yoki band-ro'yxat) bitta element, bitta uslub. */
export interface CardValue {
  head: string;
  body: string | string[];
}
export type ElementValue = string | string[] | CardValue;

export interface ElementDef {
  key: string;
  /** `slideRenderer.layout.elements.<labelKey>` */
  labelKey: string;
  /** Takrorlanuvchi element tartib raqami (karta 2) — yorliqqa qo'shiladi. */
  index?: number;
  /** Bor bo'lsa — `CardValue` elementi; sarlavha matndan `headScale` marta katta va qalin. */
  card?: { headScale: number };
  /** `list` — qatorlar (belgi yoki raqam bilan). */
  list?: "bullet" | "number";
  /** Rang va shrift standarti shablon temasidan shu rolga qarab olinadi. */
  role: ColorRole;
  font: "heading" | "body";
  box: { x: number; y: number; w: number; h: number };
  style: Required<Pick<ElementStyle, "fontSize" | "fontWeight" | "textAlign" | "lineHeight">> &
    Pick<ElementStyle, "fontStyle">;
  /** Mavzu JSON'i yo'q bo'lsa ko'rinadigan namuna. */
  placeholder: ElementValue;
  value: (slide: AnySlide) => ElementValue;
}

const raw = (slide: AnySlide, key: string): unknown => (slide as Record<string, unknown>)[key];
const text =
  (key: string, fallback = ""): ElementDef["value"] =>
  (slide) => {
    const value = raw(slide, key);
    return typeof value === "string" && value.trim() ? value : fallback;
  };
const lines =
  (key: string): ((slide: AnySlide) => string[]) =>
  (slide) => {
    const value = raw(slide, key);
    return Array.isArray(value)
      ? value.filter((item): item is string => typeof item === "string" && !!item.trim())
      : [];
  };

const TITLE_BOX = { x: 6, y: 6, w: 88, h: 14 };

function titleDef(fallback = ""): ElementDef {
  return {
    key: "title",
    labelKey: "title",
    role: "heading",
    font: "heading",
    box: TITLE_BOX,
    style: { fontSize: 3.75, fontWeight: 700, textAlign: "left", lineHeight: 1.15 },
    placeholder: fallback || "Slayd sarlavhasi",
    value: text("title", fallback),
  };
}

function itemsDef(list: "bullet" | "number", fallback: string[]): ElementDef {
  return {
    key: "items",
    labelKey: "items",
    list,
    role: "text",
    font: "body",
    box: { x: 6, y: 24, w: 88, h: 68 },
    style: { fontSize: 2.3, fontWeight: 400, textAlign: "left", lineHeight: 1.35 },
    placeholder: fallback,
    value: lines("items"),
  };
}

const SAMPLE_TEXT = "Namuna matn: o'zbek harflari — o', g', sh, ch, ng.";

// --- Ichki tuzilmali turlar: har karta/ustun/qadam alohida element ---

type Box = ElementDef["box"];
const BODY: Box = { x: 6, y: 24, w: 88, h: 68 };

/** `cols × rows` katakli to'r (chapdan o'ngga, so'ng pastga), `count` ta katak. */
function grid(cols: number, rows: number, count: number, area: Box = BODY, gap = 2): Box[] {
  const w = (area.w - gap * (cols - 1)) / cols;
  const h = (area.h - gap * (rows - 1)) / rows;
  const r = (value: number) => Math.round(value * 100) / 100;
  return Array.from({ length: count }, (_, index) => ({
    x: r(area.x + (index % cols) * (w + gap)),
    y: r(area.y + Math.floor(index / cols) * (h + gap)),
    w: r(w),
    h: r(h),
  }));
}

/** Normallashtirilgan slayd (`toSupported`: eski JSON shakllari ham o'qiladi) — erkin o'qish. */
const norm = (slide: AnySlide): Record<string, unknown> =>
  (toSupported(slide) ?? slide) as unknown as Record<string, unknown>;
const arr = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const rec = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
const s = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
const strings = (value: unknown): string[] => arr(value).map(s).filter(Boolean);

interface CardOptions {
  key: string;
  labelKey: string;
  index?: number;
  box: Box;
  role?: ColorRole;
  fontSize?: number;
  headScale?: number;
  value: (slide: AnySlide) => CardValue;
  placeholder: CardValue;
}

function cardDef(o: CardOptions): ElementDef {
  return {
    key: o.key,
    labelKey: o.labelKey,
    index: o.index,
    card: { headScale: o.headScale ?? 1.2 },
    role: o.role ?? "text",
    font: "body",
    box: o.box,
    style: { fontSize: o.fontSize ?? 2.4, fontWeight: 400, textAlign: "left", lineHeight: 1.3 },
    placeholder: o.placeholder,
    value: o.value,
  };
}

const SAMPLE_SHORT = "Namuna matn: o', g', sh, ch.";

/** `{title, text}` kartalar: `items[i]` */
function cardsFor(count: number, boxes: Box[]): ElementDef[] {
  return Array.from({ length: count }, (_, i) =>
    cardDef({
      key: `card_${i + 1}`,
      labelKey: "card",
      index: i + 1,
      box: boxes[i],
      value: (slide) => {
        const item = rec(arr(norm(slide).items)[i]);
        return { head: s(item.title), body: s(item.text) };
      },
      placeholder: { head: `Sarlavha ${i + 1}`, body: SAMPLE_SHORT },
    }),
  );
}

/** Voqealar: sana (va sarlavha) qalin, ostida matn. */
function eventsFor(count: number, boxes: Box[]): ElementDef[] {
  return Array.from({ length: count }, (_, i) =>
    cardDef({
      key: `event_${i + 1}`,
      labelKey: "event",
      index: i + 1,
      box: boxes[i],
      fontSize: 2,
      value: (slide) => {
        const event = rec(arr(norm(slide).events)[i]);
        const head = [s(event.date), s(event.title)].filter(Boolean).join(" — ");
        return { head, body: s(event.text) };
      },
      placeholder: { head: `${1900 + i * 10}-yil`, body: SAMPLE_SHORT },
    }),
  );
}

function stepsFor(count: number, boxes: Box[]): ElementDef[] {
  return Array.from({ length: count }, (_, i) =>
    cardDef({
      key: `step_${i + 1}`,
      labelKey: "step",
      index: i + 1,
      box: boxes[i],
      fontSize: 2,
      value: (slide) => {
        const step = rec(arr(norm(slide).steps)[i]);
        const title = s(step.title);
        return { head: title ? `${i + 1}. ${title}` : "", body: s(step.text) };
      },
      placeholder: { head: `${i + 1}. Qadam`, body: SAMPLE_SHORT },
    }),
  );
}

function columnsFor(count: number): ElementDef[] {
  return grid(count, 1, count).map((box, i) =>
    cardDef({
      key: `col_${i + 1}`,
      labelKey: "column",
      index: i + 1,
      box,
      value: (slide) => {
        const column = rec(arr(norm(slide).columns)[i]);
        return { head: s(column.title), body: strings(column.items) };
      },
      placeholder: { head: `Ustun ${i + 1}`, body: ["Birinchi band", "Ikkinchi band"] },
    }),
  );
}

function statsFor(count: number): ElementDef[] {
  return grid(count, 1, count).map((box, i) =>
    cardDef({
      key: `stat_${i + 1}`,
      labelKey: "stat",
      index: i + 1,
      box,
      role: "heading",
      fontSize: 2.2,
      headScale: 2.2,
      value: (slide) => {
        const stat = rec(arr(norm(slide).stats)[i]);
        const body = [s(stat.label), s(stat.text)].filter(Boolean).join("\n");
        return { head: s(stat.value), body };
      },
      placeholder: { head: `${(i + 1) * 25}%`, body: "Ko'rsatkich nomi" },
    }),
  );
}

const half = grid(2, 1, 2);
const sideDef = (
  key: string,
  labelKey: string,
  box: Box,
  read: (slide: AnySlide) => CardValue,
  head: string,
): ElementDef =>
  cardDef({
    key,
    labelKey,
    box,
    value: read,
    placeholder: { head, body: ["Birinchi band", "Ikkinchi band"] },
  });

const numbered = (fallback: string, key = "items", title = true): ElementDef[] => [
  ...(title ? [titleDef(fallback)] : []),
  {
    ...itemsDef("number", ["Birinchi band", "Ikkinchi band"]),
    value: (slide: AnySlide) => strings(norm(slide)[key]),
  },
];

const EXTRA_DEFS: Record<string, ElementDef[]> = {
  cards_4: [titleDef(), ...cardsFor(4, grid(4, 1, 4))],
  cards_2x2: [titleDef(), ...cardsFor(4, grid(2, 2, 4))],
  cards_3: [titleDef(), ...cardsFor(3, grid(3, 1, 3))],
  timeline: [titleDef(), ...eventsFor(6, grid(3, 2, 6))],
  vertical_timeline: [titleDef(), ...eventsFor(5, grid(1, 5, 5, BODY, 1.5))],
  process_steps: [titleDef(), ...stepsFor(5, grid(5, 1, 5))],
  comparison_2: [titleDef(), ...columnsFor(2)],
  comparison_3: [titleDef(), ...columnsFor(3)],
  pros_cons: [
    titleDef(),
    sideDef(
      "pros",
      "pros",
      half[0],
      (slide) => {
        const n = norm(slide);
        return { head: s(n.prosTitle), body: strings(n.pros) };
      },
      "Afzalliklari",
    ),
    sideDef(
      "cons",
      "cons",
      half[1],
      (slide) => {
        const n = norm(slide);
        return { head: s(n.consTitle), body: strings(n.cons) };
      },
      "Kamchiliklari",
    ),
  ],
  before_after: [
    titleDef(),
    ...(["before", "after"] as const).map((side, i) =>
      sideDef(
        side,
        side,
        half[i],
        (slide) => {
          const part = rec(norm(slide)[side]);
          return { head: s(part.title), body: strings(part.items) };
        },
        side === "before" ? "Avval" : "Keyin",
      ),
    ),
  ],
  person_profile: [
    {
      ...titleDef(),
      placeholder: "Shaxs ismi",
      value: text("name"),
    },
    {
      key: "subtitle",
      labelKey: "subtitle",
      role: "accentText",
      font: "heading",
      box: { x: 6, y: 24, w: 88, h: 10 },
      style: { fontSize: 2.6, fontWeight: 600, textAlign: "left", lineHeight: 1.2 },
      placeholder: "1635–1703 · Ingliz olimi",
      value: (slide) =>
        [text("years")(slide), text("role")(slide)].filter((part) => part !== "").join(" · "),
    },
    {
      ...itemsDef("bullet", ["Birinchi fakt", "Ikkinchi fakt"]),
      box: { x: 6, y: 38, w: 88, h: 54 },
      value: lines("facts"),
    },
  ],
  facts: [titleDef(), ...statsFor(4)],
  statistics: [titleDef(), ...statsFor(4)],
  quiz: numbered(DEFAULT_TITLES.quiz),
  true_false: numbered(DEFAULT_TITLES.true_false),
  fill_blanks: [
    titleDef(DEFAULT_TITLES.fill_blanks),
    {
      ...itemsDef("number", ["Gap ________ bo'sh joy bilan", "Ikkinchi gap ________"]),
      value: (slide: AnySlide) =>
        strings(norm(slide).sentences).map((line) => line.replaceAll("___", "________")),
    },
  ],
};

/** Maket tahrirlanadigan slayd turlari (qolganlari — renderer'ning o'z maketida). */
export const ELEMENT_DEFS: Record<string, ElementDef[]> = {
  title: [
    {
      key: "title",
      labelKey: "title",
      role: "heading",
      font: "heading",
      box: { x: 8, y: 26, w: 84, h: 28 },
      style: { fontSize: 5, fontWeight: 700, textAlign: "center", lineHeight: 1.08 },
      placeholder: "Taqdimot sarlavhasi",
      value: text("title"),
    },
    {
      key: "subtitle",
      labelKey: "subtitle",
      role: "text",
      font: "body",
      box: { x: 12, y: 58, w: 76, h: 20 },
      style: { fontSize: 2.2, fontWeight: 400, textAlign: "center", lineHeight: 1.25 },
      placeholder: "Qisqa izoh yoki mavzu",
      value: text("subtitle"),
    },
  ],
  ending: [
    {
      key: "title",
      labelKey: "title",
      role: "heading",
      font: "heading",
      box: { x: 8, y: 26, w: 84, h: 28 },
      style: { fontSize: 5, fontWeight: 700, textAlign: "center", lineHeight: 1.08 },
      placeholder: ENDING_TITLE,
      value: text("title", ENDING_TITLE),
    },
    {
      key: "description",
      labelKey: "description",
      role: "text",
      font: "body",
      box: { x: 12, y: 58, w: 76, h: 20 },
      style: { fontSize: 2.2, fontWeight: 400, textAlign: "center", lineHeight: 1.25 },
      placeholder: "8-sinf · Mavzu nomi",
      value: text("description"),
    },
  ],
  plan: [titleDef(DEFAULT_TITLES.plan), itemsDef("number", ["Birinchi band", "Ikkinchi band"])],
  summary: [
    titleDef(DEFAULT_TITLES.summary),
    itemsDef("number", ["Asosiy xulosa", "Ikkinchi xulosa"]),
  ],
  points: [titleDef(), itemsDef("bullet", ["Birinchi fikr", "Ikkinchi fikr", "Uchinchi fikr"])],
  subtitle_description: [
    titleDef(),
    {
      key: "subtitle",
      labelKey: "subtitle",
      role: "accentText",
      font: "heading",
      box: { x: 6, y: 24, w: 88, h: 10 },
      style: { fontSize: 2.6, fontWeight: 600, textAlign: "left", lineHeight: 1.2 },
      placeholder: "Qism sarlavhasi",
      value: text("subtitle"),
    },
    {
      key: "description",
      labelKey: "description",
      role: "text",
      font: "body",
      box: { x: 6, y: 38, w: 88, h: 54 },
      style: { fontSize: 2.1, fontWeight: 400, textAlign: "left", lineHeight: 1.35 },
      placeholder: SAMPLE_TEXT,
      value: text("description"),
    },
  ],
  definition: [
    {
      key: "term",
      labelKey: "term",
      role: "heading",
      font: "heading",
      box: { x: 6, y: 12, w: 88, h: 20 },
      style: { fontSize: 4.5, fontWeight: 700, textAlign: "left", lineHeight: 1.1 },
      placeholder: "Atama",
      value: text("term"),
    },
    {
      key: "text",
      labelKey: "text",
      role: "text",
      font: "body",
      box: { x: 6, y: 36, w: 88, h: 52 },
      style: { fontSize: 2.6, fontWeight: 400, textAlign: "left", lineHeight: 1.35 },
      placeholder: SAMPLE_TEXT,
      value: text("text"),
    },
  ],
  quote: [
    {
      key: "text",
      labelKey: "quote",
      role: "heading",
      font: "heading",
      box: { x: 10, y: 20, w: 80, h: 46 },
      style: {
        fontSize: 3.4,
        fontWeight: 600,
        textAlign: "center",
        lineHeight: 1.25,
        fontStyle: "italic",
      },
      placeholder: "Ilhomlantiruvchi iqtibos matni.",
      value: text("text"),
    },
    {
      key: "author",
      labelKey: "author",
      role: "accentText",
      font: "body",
      box: { x: 10, y: 70, w: 80, h: 8 },
      style: { fontSize: 2.2, fontWeight: 600, textAlign: "center", lineHeight: 1.2 },
      placeholder: "Muallif",
      value: text("author"),
    },
    {
      key: "source",
      labelKey: "source",
      role: "muted",
      font: "body",
      box: { x: 10, y: 79, w: 80, h: 7 },
      style: { fontSize: 1.6, fontWeight: 400, textAlign: "center", lineHeight: 1.2 },
      placeholder: "Manba",
      value: text("source"),
    },
  ],
  key_takeaway: [
    titleDef(DEFAULT_TITLES.key_takeaway),
    {
      key: "text",
      labelKey: "text",
      role: "heading",
      font: "heading",
      box: { x: 8, y: 26, w: 84, h: 56 },
      style: { fontSize: 3.4, fontWeight: 600, textAlign: "center", lineHeight: 1.25 },
      placeholder: SAMPLE_TEXT,
      value: text("text"),
    },
  ],
  did_you_know: [
    titleDef(DEFAULT_TITLES.did_you_know),
    {
      key: "text",
      labelKey: "text",
      role: "text",
      font: "body",
      box: { x: 6, y: 26, w: 88, h: 52 },
      style: { fontSize: 2.4, fontWeight: 400, textAlign: "left", lineHeight: 1.35 },
      placeholder: SAMPLE_TEXT,
      value: text("text"),
    },
    {
      key: "source",
      labelKey: "source",
      role: "muted",
      font: "body",
      box: { x: 6, y: 82, w: 88, h: 8 },
      style: { fontSize: 1.5, fontWeight: 400, textAlign: "left", lineHeight: 1.2 },
      placeholder: "Manba",
      value: text("source"),
    },
  ],
  discussion: [
    titleDef(DEFAULT_TITLES.discussion),
    {
      key: "question",
      labelKey: "question",
      role: "heading",
      font: "heading",
      box: { x: 6, y: 24, w: 88, h: 18 },
      style: { fontSize: 2.9, fontWeight: 600, textAlign: "left", lineHeight: 1.2 },
      placeholder: "Muhokama savoli?",
      value: text("question"),
    },
    {
      key: "prompts",
      labelKey: "prompts",
      list: "bullet",
      role: "text",
      font: "body",
      box: { x: 6, y: 46, w: 88, h: 46 },
      style: { fontSize: 2.1, fontWeight: 400, textAlign: "left", lineHeight: 1.35 },
      placeholder: ["Birinchi yo'naltiruvchi savol", "Ikkinchi yo'naltiruvchi savol"],
      value: lines("prompts"),
    },
  ],
  ...EXTRA_DEFS,
};

export const LAYOUT_TYPES = Object.keys(ELEMENT_DEFS);

/** Muharrir chap panelidagi guruhlar (`slideRenderer.layout.groups.<key>`). */
export const LAYOUT_GROUPS: { key: string; types: string[] }[] = [
  {
    key: "text",
    types: [
      "title",
      "subtitle_description",
      "definition",
      "quote",
      "key_takeaway",
      "did_you_know",
      "person_profile",
      "ending",
    ],
  },
  { key: "lists", types: ["plan", "summary", "points", "discussion"] },
  { key: "cards", types: ["cards_3", "cards_4", "cards_2x2"] },
  { key: "flow", types: ["timeline", "vertical_timeline", "process_steps"] },
  { key: "compare", types: ["comparison_2", "comparison_3", "pros_cons", "before_after"] },
  { key: "numbers", types: ["statistics", "facts"] },
  { key: "questions", types: ["quiz", "true_false", "fill_blanks"] },
];

export const hasElementDefs = (type: string): boolean => type in ELEMENT_DEFS;

/** Shu tur uchun saqlangan maket bor (bo'sh emas) — renderer o'z maketi o'rniga shuni chizadi. */
export function hasSavedLayout(type: string, layouts: SlideLayouts | null | undefined): boolean {
  return hasElementDefs(type) && !!layouts?.[type] && Object.keys(layouts[type]).length > 0;
}

/** Maketi sozlangan (saqlangan) slayd turlari. */
export function customizedTypes(layouts: SlideLayouts | null | undefined): string[] {
  return LAYOUT_TYPES.filter((type) => hasSavedLayout(type, layouts));
}

/**
 * Boshqa shablon maketini nusxalash: `types` dagi turlar `source` dan olinib `target` ustiga
 * yoziladi (qolgan turlar o'zgarmaydi). Nusxa chuqur — manba bilan umumiy obyekt qolmaydi.
 */
export function mergeLayouts(
  target: SlideLayouts,
  source: SlideLayouts | null | undefined,
  types: readonly string[],
): SlideLayouts {
  const next: SlideLayouts = { ...target };
  for (const type of types) {
    if (hasSavedLayout(type, source)) next[type] = structuredClone(source![type]);
  }
  return next;
}

/** Standart element joyi (tema va uslubsiz). */
export function defaultLayout(def: ElementDef): ElementLayout {
  return { ...def.box, visible: true, style: { ...def.style, autoFit: true } };
}

/** Saqlangan sozlama + standart: yetishmagan maydonlar standartdan. */
export function resolveLayout(def: ElementDef, saved?: ElementLayout): ElementLayout {
  const base = defaultLayout(def);
  if (!saved) return base;
  return {
    x: saved.x,
    y: saved.y,
    w: saved.w,
    h: saved.h,
    visible: saved.visible !== false,
    style: { ...base.style, ...saved.style },
  };
}

/** Tur uchun hamma elementning to'liq (standart bilan birlashgan) maketi. */
export function resolveSlideLayout(
  type: string,
  layouts: SlideLayouts | null | undefined,
): Record<string, ElementLayout> {
  const out: Record<string, ElementLayout> = {};
  for (const def of ELEMENT_DEFS[type] ?? [])
    out[def.key] = resolveLayout(def, layouts?.[type]?.[def.key]);
  return out;
}

const bullets = (items: string[], list: "bullet" | "number" = "bullet"): string =>
  items.map((item, index) => `${list === "number" ? `${index + 1}.` : "•"} ${item}`).join("\n");

const isCard = (value: ElementValue): value is CardValue =>
  typeof value === "object" && !Array.isArray(value);

/** Elementning ko'rinadigan qismlari: mavzu JSON'i, bo'lmasa (`usePlaceholder`) namuna. */
export function elementParts(
  def: ElementDef,
  slide: AnySlide,
  usePlaceholder = false,
): { head: string; text: string } {
  const value = def.value(slide);
  const body = (item: string | string[], list = def.list): string =>
    Array.isArray(item) ? bullets(item, list ?? "bullet") : item;
  if (isCard(value)) {
    const filled =
      value.head.trim() || (Array.isArray(value.body) ? value.body.length : value.body.trim());
    const chosen = filled || !usePlaceholder || !isCard(def.placeholder) ? value : def.placeholder;
    return { head: chosen.head, text: body(chosen.body, "bullet") };
  }
  const filled = Array.isArray(value) ? value.length > 0 : value.trim().length > 0;
  const chosen = filled ? value : usePlaceholder ? (def.placeholder as string | string[]) : value;
  return { head: "", text: body(chosen) };
}

/** Elementning ko'rinadigan matni (sarlavha va matn qatorlar bilan birlashgan). */
export function elementValue(def: ElementDef, slide: AnySlide, usePlaceholder = false): string {
  const { head, text } = elementParts(def, slide, usePlaceholder);
  return head ? `${head}\n${text}`.trim() : text;
}

/** Rol → tema rangi. */
export const roleColor = (role: ColorRole, colors: SlideColors): string => colors[role];

/** `fontSize` (% eniga) → sahna pikseli. */
export const fontPx = (percent: number): number => (percent / 100) * STAGE_PX;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** Elementni slayd ichida ushlab turadi (x/y/w/h foizda, eng kichik 1%). */
export function clampBox<T extends Pick<ElementLayout, "x" | "y" | "w" | "h">>(box: T): T {
  const w = clamp(box.w, 1, 100);
  const h = clamp(box.h, 1, 100);
  return { ...box, w, h, x: clamp(box.x, 0, 100 - w), y: clamp(box.y, 0, 100 - h) };
}

export const round = (value: number, digits = 2): number => {
  const k = 10 ** digits;
  return Math.round(value * k) / k;
};

/** Snap nuqtalari (foizda): chetlar va markaz. */
export const SNAP_POINTS = [0, 50, 100] as const;
export const SNAP_THRESHOLD = 0.8;

/**
 * Elementning bir o'qdagi (`start`, `size`) chetlari yoki markazi snap nuqtasiga yaqin bo'lsa —
 * siljitilgan boshlanish va qaysi nuqtaga yopishgani; aks holda `null`.
 */
export function snapAxis(
  start: number,
  size: number,
  threshold = SNAP_THRESHOLD,
): { start: number; line: number } | null {
  let best: { start: number; line: number; distance: number } | null = null;
  const anchors = [
    { at: start, offset: 0 },
    { at: start + size / 2, offset: size / 2 },
    { at: start + size, offset: size },
  ];
  for (const point of SNAP_POINTS) {
    for (const anchor of anchors) {
      const distance = Math.abs(anchor.at - point);
      if (distance <= threshold && (!best || distance < best.distance)) {
        best = { start: point - anchor.offset, line: point, distance };
      }
    }
  }
  return best && { start: best.start, line: best.line };
}

/** Maket tarkibi bo'yicha farq (saqlanmagan o'zgarishni aniqlash uchun). */
export const sameLayouts = (a: unknown, b: unknown): boolean =>
  JSON.stringify(sortKeys(a)) === JSON.stringify(sortKeys(b));

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, item]) => [key, sortKeys(item)]),
    );
  }
  return value;
}

/** Vaqt chizig'i turlari: matn elementlari yoniga chiziq va nuqtalar chiziladi (karta emas). */
export const TIMELINE_TYPES: readonly string[] = ["timeline", "vertical_timeline"];
/** Nuqta eni, slayd eniga nisbatan foiz. */
export const DOT_WIDTH = 1.3;

export interface Connectors {
  lines: { x1: number; y1: number; x2: number; y2: number }[];
  dots: { x: number; y: number }[];
}

type PlacedBox = Pick<ElementLayout, "x" | "y" | "w" | "h">;

/** Ko'rinadigan voqea qutilari → chiziq va nuqtalar (foizda). Backend `connectors` bilan bir xil. */
export function connectors(type: string, boxes: PlacedBox[]): Connectors {
  if (boxes.length === 0) return { lines: [], dots: [] };
  if (type === "vertical_timeline") {
    const x = Math.min(...boxes.map((box) => box.x)) - 1.6;
    const first = boxes[0].y + 1.8;
    const last = boxes[boxes.length - 1].y + 1.8;
    return {
      lines: boxes.length > 1 ? [{ x1: x, y1: first, x2: x, y2: last }] : [],
      dots: boxes.map((box) => ({ x, y: box.y + 1.8 })),
    };
  }
  const rows = new Map<number, PlacedBox[]>();
  for (const box of boxes) {
    const key = Math.round(box.y * 10) / 10;
    rows.set(key, [...(rows.get(key) ?? []), box]);
  }
  const out: Connectors = { lines: [], dots: [] };
  for (const row of rows.values()) {
    const y = row[0].y - 1.2;
    out.lines.push({
      x1: Math.min(...row.map((box) => box.x)),
      y1: y,
      x2: Math.max(...row.map((box) => box.x + box.w)),
      y2: y,
    });
    for (const box of row) out.dots.push({ x: box.x + 0.7, y });
  }
  return out;
}
