/**
 * Slayd JSON'i (backend `deck/kinds/*.py` sxemasi — o'zgarmaydi; tekshiruv serverda). Renderer
 * `SUPPORTED_TYPES` ni chizadi, qolganlari uchun «hali yo'q» belgisi (type'lar guruhlab qo'shiladi).
 */

import type { SlideBackground } from "./theme";

export interface TitleSlide {
  type: "title";
  title: string;
  subtitle?: string | null;
}

/** Yakuniy slayd: «E'tiboringiz uchun rahmat!» va izoh (sinf, dars mavzusi). Titul bilan bir xil chiziladi. */
export interface EndingSlide {
  type: "ending";
  title?: string | null;
  description?: string | null;
}

export interface PlanSlide {
  type: "plan";
  title?: string | null;
  items: string[];
}

export interface Cards4Slide {
  type: "cards_4";
  title: string;
  items: { title: string; text: string }[];
}

export interface TimelineSlide {
  type: "timeline";
  title: string;
  events: { date: string; title?: string | null; text: string }[];
}

export interface SummarySlide {
  type: "summary";
  title?: string | null;
  items: string[];
}

/** Raqamli kartalar: `cards_4` (1–4), `cards_2x2` (doim 2 ustun), `cards_3` (bir qatorda). */
export interface CardsSlide {
  type: "cards_2x2" | "cards_3";
  title: string;
  items: { title: string; text: string }[];
}

/** Raqamlar: katta qiymat, nomi va (`statistics` da) qisqa izoh. `facts` — eski nomi. */
export interface FactsSlide {
  type: "facts" | "statistics";
  title: string;
  stats: { value: string; label: string; text?: string | null }[];
}

export interface DidYouKnowSlide {
  type: "did_you_know";
  title?: string | null;
  text: string;
  source?: string | null;
}

export interface PointsSlide {
  type: "points";
  title: string;
  items: string[];
}

export interface KeyTakeawaySlide {
  type: "key_takeaway";
  title?: string | null;
  text: string;
}

export interface VocabularySlide {
  type: "vocabulary";
  title?: string | null;
  words: { word: string; translation: string; example?: string | null }[];
}

export interface DiscussionSlide {
  type: "discussion";
  title?: string | null;
  question: string;
  prompts: string[];
}

/** Ikki yoki uch ustunli taqqoslash. */
export interface ComparisonSlide {
  type: "comparison_2" | "comparison_3";
  title: string;
  columns: { title: string; items: string[] }[];
}

export interface ProsConsSlide {
  type: "pros_cons";
  title: string;
  prosTitle: string;
  pros: string[];
  consTitle: string;
  cons: string[];
}

export interface BeforeAfterSlide {
  type: "before_after";
  title: string;
  before: { title: string; items: string[] };
  after: { title: string; items: string[] };
}

export interface CauseEffectSlide {
  type: "cause_effect";
  title: string;
  causes: string[];
  event?: string | null;
  effects: string[];
}

export interface VerticalTimelineSlide {
  type: "vertical_timeline";
  title: string;
  events: { date: string; title?: string | null; text: string }[];
}

export interface StepsSlide {
  type: "process_steps" | "cycle";
  title: string;
  /** Faqat `cycle`: halqa markazidagi so'z. */
  center?: string | null;
  steps: { title: string; text: string }[];
}

export interface PyramidSlide {
  type: "pyramid";
  title: string;
  levels: { title: string; text?: string | null }[];
}

export interface SubtitleDescriptionSlide {
  type: "subtitle_description";
  title: string;
  subtitle: string;
  description: string;
}

export interface DefinitionSlide {
  type: "definition";
  term: string;
  text: string;
}

export interface QuoteSlide {
  type: "quote";
  text: string;
  author?: string | null;
  source?: string | null;
}

/** `formula`, `symbols[].symbol` — LaTeX. */
export interface FormulaSlide {
  type: "formula";
  title: string;
  formula: string;
  text?: string | null;
  symbols: { symbol: string; meaning: string }[];
}

export interface SolutionStepsSlide {
  type: "solution_steps";
  title: string;
  problem: string;
  /** `formula` — LaTeX. */
  steps: { text: string; formula?: string | null }[];
  answer?: string | null;
}

export interface TaskSlide {
  type: "task";
  title?: string | null;
  text: string;
  items: string[];
  hint?: string | null;
}

export interface CodeSlide {
  type: "code";
  title: string;
  language?: string | null;
  code: string;
  text?: string | null;
}

/** Savollar (`quiz`) yoki tasdiqlar (`true_false`): oddiy raqamli ro'yxat, variant/javobsiz. Eski
 * JSON (`question` + `options`, `statements: [{text, answer}]`) ham o'qiladi. */
export interface QuestionListSlide {
  type: "quiz" | "true_false";
  title?: string | null;
  items: string[];
}

/** Rasm joyi: `asset_id` — yuklangan rasm yo'li, `url` — tayyor manzil (berilsa). */
export interface ImageRef {
  description: string;
  assetId: string | null;
  url: string | null;
}

export interface FillBlanksSlide {
  type: "fill_blanks";
  title?: string | null;
  /** `___` — bo'sh joy (javob slaydda ko'rsatilmaydi). */
  sentences: string[];
}

export interface CategoryChartSlide {
  type: "bar_chart" | "line_chart";
  title: string;
  unit?: string | null;
  categories: string[];
  series: { name: string; values: number[] }[];
}

export interface PieChartSlide {
  type: "pie_chart";
  title: string;
  items: { label: string; value: number }[];
}

export interface ImageTextSlide {
  type: "image_text";
  title: string;
  text: string;
  image: ImageRef;
  imageSide: "left" | "right";
}

export interface FullImageSlide {
  type: "full_image";
  image: ImageRef;
  title?: string | null;
  caption?: string | null;
}

export interface ImageGallerySlide {
  type: "image_gallery";
  title: string;
  images: { image: ImageRef; caption?: string | null }[];
}

export interface PersonProfileSlide {
  type: "person_profile";
  name: string;
  years?: string | null;
  role?: string | null;
  image: ImageRef | null;
  facts: string[];
}

export interface LabeledDiagramSlide {
  type: "labeled_diagram";
  title: string;
  image: ImageRef;
  /** `x`, `y` — rasmga nisbatan foizda. */
  labels: { x: number; y: number; text: string }[];
}

export type SupportedSlide =
  | TitleSlide
  | PlanSlide
  | Cards4Slide
  | TimelineSlide
  | SummarySlide
  | CardsSlide
  | FactsSlide
  | DidYouKnowSlide
  | PointsSlide
  | KeyTakeawaySlide
  | VocabularySlide
  | DiscussionSlide
  | ComparisonSlide
  | ProsConsSlide
  | BeforeAfterSlide
  | CauseEffectSlide
  | VerticalTimelineSlide
  | StepsSlide
  | PyramidSlide
  | SubtitleDescriptionSlide
  | DefinitionSlide
  | QuoteSlide
  | FormulaSlide
  | SolutionStepsSlide
  | TaskSlide
  | CodeSlide
  | QuestionListSlide
  | FillBlanksSlide
  | CategoryChartSlide
  | PieChartSlide
  | ImageTextSlide
  | FullImageSlide
  | ImageGallerySlide
  | PersonProfileSlide
  | LabeledDiagramSlide;
export type SupportedType = SupportedSlide["type"];

/** Ixtiyoriy slayd (JSON'dan): kamida `type`. */
export interface AnySlide {
  type: string;
  [key: string]: unknown;
}

/** `ending` renderer'da titul sifatida chiziladi (`toSupported`). */
export const SUPPORTED_TYPES: readonly (SupportedType | "ending")[] = [
  "title",
  "ending",
  "plan",
  "cards_4",
  "timeline",
  "summary",
  "cards_2x2",
  "cards_3",
  "facts",
  "did_you_know",
  "points",
  "key_takeaway",
  "vocabulary",
  "discussion",
  "comparison_2",
  "comparison_3",
  "pros_cons",
  "before_after",
  "cause_effect",
  "vertical_timeline",
  "process_steps",
  "cycle",
  "pyramid",
  "subtitle_description",
  "definition",
  "quote",
  "formula",
  "solution_steps",
  "task",
  "code",
  "quiz",
  "true_false",
  "fill_blanks",
  "statistics",
  "bar_chart",
  "line_chart",
  "pie_chart",
  "image_text",
  "full_image",
  "image_gallery",
  "person_profile",
  "labeled_diagram",
];

export function isSupported(slide: AnySlide): boolean {
  return (SUPPORTED_TYPES as readonly string[]).includes(slide.type);
}

const str = (value: unknown): string =>
  typeof value === "string" ? value : typeof value === "number" ? String(value) : "";
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const num = (value: unknown): number => {
  const parsed =
    typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(parsed) ? parsed : 0;
};
const obj = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

/**
 * JSON'dagi slayd → renderer tipi (maydonlar xavfsiz o'qiladi: noto'g'ri turdagi qiymat bo'sh
 * bo'lib chiziladi, renderer yiqilmaydi). Qo'llab-quvvatlanmagan type — `null`. Sxema tekshiruvi
 * serverda (`slide-types/`, `validate/`).
 */
export function toSupported(slide: AnySlide): SupportedSlide | null {
  switch (slide.type) {
    case "title":
      return { type: "title", title: str(slide.title), subtitle: str(slide.subtitle) || null };
    case "ending":
      return {
        type: "title",
        title: str(slide.title) || ENDING_TITLE,
        subtitle: str(slide.description) || null,
      };
    case "plan":
    case "summary":
      return {
        type: slide.type,
        title: str(slide.title) || null,
        items: list(slide.items).map(str),
      };
    case "cards_4":
      return {
        type: "cards_4",
        title: str(slide.title),
        items: list(slide.items).map((item) => ({
          title: str(obj(item).title),
          text: str(obj(item).text),
        })),
      };
    case "timeline":
      return {
        type: "timeline",
        title: str(slide.title),
        events: list(slide.events).map((event) => ({
          date: str(obj(event).date),
          title: str(obj(event).title) || null,
          text: str(obj(event).text),
        })),
      };
    case "cards_2x2":
    case "cards_3":
      return {
        type: slide.type,
        title: str(slide.title),
        items: list(slide.items).map((item) => ({
          title: str(obj(item).title),
          text: str(obj(item).text),
        })),
      };
    case "facts":
    case "statistics":
      return {
        type: slide.type,
        title: str(slide.title),
        stats: list(slide.stats).map((stat) => ({
          value: str(obj(stat).value),
          label: str(obj(stat).label),
          text: str(obj(stat).text) || null,
        })),
      };
    case "did_you_know":
      return {
        type: "did_you_know",
        title: str(slide.title) || null,
        text: str(slide.text),
        source: str(slide.source) || null,
      };
    case "points":
      return { type: "points", title: str(slide.title), items: list(slide.items).map(str) };
    case "key_takeaway":
      return { type: "key_takeaway", title: str(slide.title) || null, text: str(slide.text) };
    case "vocabulary":
      return {
        type: "vocabulary",
        title: str(slide.title) || null,
        words: list(slide.words).map((word) => ({
          word: str(obj(word).word),
          translation: str(obj(word).translation),
          example: str(obj(word).example) || null,
        })),
      };
    case "discussion":
      return {
        type: "discussion",
        title: str(slide.title) || null,
        question: str(slide.question),
        prompts: list(slide.prompts).map(str),
      };
    case "comparison_2": {
      const side = (value: unknown) => ({
        title: str(obj(value).title),
        items: list(obj(value).items).map(str),
      });
      return {
        type: "comparison_2",
        title: str(slide.title),
        columns: [side(slide.left), side(slide.right)],
      };
    }
    case "comparison_3":
      return {
        type: "comparison_3",
        title: str(slide.title),
        columns: list(slide.columns).map((column) => ({
          title: str(obj(column).title),
          items: list(obj(column).items).map(str),
        })),
      };
    case "pros_cons":
      return {
        type: "pros_cons",
        title: str(slide.title),
        prosTitle: str(slide.pros_title) || SLIDE_WORDS.pros,
        pros: list(slide.pros).map(str),
        consTitle: str(slide.cons_title) || SLIDE_WORDS.cons,
        cons: list(slide.cons).map(str),
      };
    case "before_after": {
      const side = (value: unknown, fallback: string) => ({
        title: str(obj(value).title) || fallback,
        items: list(obj(value).items).map(str),
      });
      return {
        type: "before_after",
        title: str(slide.title),
        before: side(slide.before, SLIDE_WORDS.before),
        after: side(slide.after, SLIDE_WORDS.after),
      };
    }
    case "cause_effect":
      return {
        type: "cause_effect",
        title: str(slide.title),
        causes: list(slide.causes).map(str),
        event: str(slide.event) || null,
        effects: list(slide.effects).map(str),
      };
    case "vertical_timeline":
      return {
        type: "vertical_timeline",
        title: str(slide.title),
        events: list(slide.events).map((event) => ({
          date: str(obj(event).date),
          title: str(obj(event).title) || null,
          text: str(obj(event).text),
        })),
      };
    case "process_steps":
    case "cycle":
      return {
        type: slide.type,
        title: str(slide.title),
        center: slide.type === "cycle" ? str(slide.center) || null : null,
        steps: list(slide.steps).map((step) => ({
          title: str(obj(step).title),
          text: str(obj(step).text),
        })),
      };
    case "pyramid":
      return {
        type: "pyramid",
        title: str(slide.title),
        levels: list(slide.levels).map((level) => ({
          title: str(obj(level).title),
          text: str(obj(level).text) || null,
        })),
      };
    case "subtitle_description":
      return {
        type: "subtitle_description",
        title: str(slide.title),
        subtitle: str(slide.subtitle),
        description: str(slide.description),
      };
    case "definition":
      return { type: "definition", term: str(slide.term), text: str(slide.text) };
    case "quote":
      return {
        type: "quote",
        text: str(slide.text),
        author: str(slide.author) || null,
        source: str(slide.source) || null,
      };
    case "formula":
      return {
        type: "formula",
        title: str(slide.title),
        formula: str(slide.formula),
        text: str(slide.text) || null,
        symbols: list(slide.symbols).map((symbol) => ({
          symbol: str(obj(symbol).symbol),
          meaning: str(obj(symbol).meaning),
        })),
      };
    case "solution_steps":
      return {
        type: "solution_steps",
        title: str(slide.title),
        problem: str(slide.problem),
        steps: list(slide.steps).map((step) => ({
          text: str(obj(step).text),
          formula: str(obj(step).formula) || null,
        })),
        answer: str(slide.answer) || null,
      };
    case "task":
      return {
        type: "task",
        title: str(slide.title) || null,
        text: str(slide.text),
        items: list(slide.items).map(str),
        hint: str(slide.hint) || null,
      };
    case "code":
      return {
        type: "code",
        title: str(slide.title),
        language: str(slide.language) || null,
        code: str(slide.code),
        text: str(slide.text) || null,
      };
    case "quiz": {
      const questions = list(slide.questions).map(str);
      return {
        type: "quiz",
        title: str(slide.title) || null,
        items: questions.length ? questions : [str(slide.question)].filter(Boolean),
      };
    }
    case "true_false":
      return {
        type: "true_false",
        title: str(slide.title) || null,
        items: list(slide.statements).map((item) =>
          typeof item === "string" ? item : str(obj(item).text),
        ),
      };
    case "fill_blanks":
      return {
        type: "fill_blanks",
        title: str(slide.title) || null,
        sentences: list(slide.sentences).map((item) =>
          typeof item === "string" ? item : str(obj(item).text),
        ),
      };
    case "bar_chart":
    case "line_chart":
      return {
        type: slide.type,
        title: str(slide.title),
        unit: str(slide.unit) || null,
        categories: list(slide.categories).map(str),
        series: list(slide.series).map((item) => ({
          name: str(obj(item).name),
          values: list(obj(item).values).map(num),
        })),
      };
    case "pie_chart":
      return {
        type: "pie_chart",
        title: str(slide.title),
        items: list(slide.items).map((item) => ({
          label: str(obj(item).label),
          value: Math.max(num(obj(item).value), 0),
        })),
      };
    case "image_text":
      return {
        type: "image_text",
        title: str(slide.title),
        text: str(slide.text),
        image: imageOf(slide.image),
        imageSide: slide.image_side === "left" ? "left" : "right",
      };
    case "full_image":
      return {
        type: "full_image",
        image: imageOf(slide.image),
        title: str(slide.title) || null,
        caption: str(slide.caption) || null,
      };
    case "image_gallery":
      return {
        type: "image_gallery",
        title: str(slide.title),
        images: list(slide.images).map((item) => ({
          image: imageOf(obj(item).image),
          caption: str(obj(item).caption) || null,
        })),
      };
    case "person_profile":
      return {
        type: "person_profile",
        name: str(slide.name),
        years: str(slide.years) || null,
        role: str(slide.role) || null,
        image: slide.image ? imageOf(slide.image) : null,
        facts: list(slide.facts).map(str),
      };
    case "labeled_diagram":
      return {
        type: "labeled_diagram",
        title: str(slide.title),
        image: imageOf(slide.image),
        labels: list(slide.labels).map((item) => ({
          x: Math.min(Math.max(num(obj(item).x), 0), 100),
          y: Math.min(Math.max(num(obj(item).y), 0), 100),
          text: str(obj(item).text),
        })),
      };
    default:
      return null;
  }
}

function imageOf(value: unknown): ImageRef {
  const image = obj(value);
  return {
    description: str(image.description),
    assetId: str(image.asset_id) || null,
    url: str(image.url) || null,
  };
}

/** Fon turi: faqat titul slayd titul fonida (backend registry `background`). */
export const backgroundOf = (slide: AnySlide): SlideBackground =>
  slide.type === "title" || slide.type === "ending" ? "title" : "content";

/** Slayd ichidagi standart sarlavhalar — slayd mazmuni (har doim o'zbekcha, backend
 * `DEFAULT_TITLE` bilan bir xil), UI matni emas. */
export const DEFAULT_TITLES = {
  plan: "Dars rejasi",
  summary: "Xulosa",
  did_you_know: "Bilasizmi?",
  key_takeaway: "Asosiy fikr",
  vocabulary: "Yangi so'zlar",
  discussion: "Muhokama",
  task: "Mustaqil topshiriq",
  quiz: "Savollar",
  true_false: "To'g'ri yoki noto'g'ri?",
  fill_blanks: "Bo'sh joyni to'ldiring",
} as const;

/**
 * Har taqdimot oxiridagi yakuniy slayd (JSON'ga yozilmaydi, titul fonida, o'rtada). Backend
 * `deck/render.py` `ENDING` bilan bir xil — PPTX oxirida ham shu.
 */
export const ENDING_TITLE = "E'tiboringiz uchun rahmat!";

/** Backend `ending_slide(grade, topic)` bilan bir xil: izohda «8-sinf · Mavzu». */
export function endingSlide(grade?: number | null, topic?: string | null): EndingSlide & AnySlide {
  const parts = [grade ? `${grade}-sinf` : "", topic?.trim() ?? ""].filter(Boolean);
  const text = parts.join(" · ");
  return {
    type: "ending",
    title: ENDING_TITLE,
    description: text ? (text.length <= 120 ? text : `${text.slice(0, 119)}…`) : null,
  };
}

export const ENDING_SLIDE = endingSlide();

/** Taqdimot slaydlari + oxirida yakuniy slayd (JSON o'zi `ending` bilan tugasa — qo'shilmaydi). */
export const withEnding = (
  slides: AnySlide[],
  grade?: number | null,
  topic?: string | null,
): AnySlide[] =>
  slides.at(-1)?.type === "ending" ? slides : [...slides, endingSlide(grade, topic)];

/** `fill_blanks` bo'sh joyi: 3 va undan ko'p `_` bitta keng chiziqqa (backend `kinds/fill_blanks.py`
 * `_shown` bilan bir xil — `____` ham ortiqcha `_` qoldirmaydi). */
export const BLANK_SHOWN = "________";
export const showBlanks = (sentence: string): string => sentence.replace(/_{3,}/g, BLANK_SHOWN);

/** Slayd ichidagi so'zlar (backend bilan bir xil). */
export const SLIDE_WORDS = {
  source: "Manba",
  pros: "Afzalliklari",
  cons: "Kamchiliklari",
  before: "Avval",
  after: "Keyin",
  causes: "Sabablar",
  effects: "Oqibatlar",
  answer: "Javob",
  hint: "Maslahat",
} as const;

export type ParsedDeck =
  { ok: true; slides: AnySlide[] } | { ok: false; error: "parse" | "shape"; message?: string };

const isSlide = (value: unknown): value is AnySlide =>
  !!value &&
  typeof value === "object" &&
  !Array.isArray(value) &&
  typeof (value as { type?: unknown }).type === "string";

/** Matn → slaydlar: `{slides: [...]}` (taqdimot JSON'i) yoki to'g'ridan-to'g'ri ro'yxat. */
export function parseDeck(text: string): ParsedDeck {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (error) {
    return { ok: false, error: "parse", message: (error as Error).message };
  }
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === "object"
      ? (raw as { slides?: unknown }).slides
      : undefined;
  if (!Array.isArray(list) || !list.every(isSlide)) return { ok: false, error: "shape" };
  return { ok: true, slides: list };
}
