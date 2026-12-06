import { DEMO_PRESENTATIONS } from "@/mocks/presentation-demo";
import { parseDeck } from "./parse";
import type { DemoThemeId } from "./theme";
import type { Deck, TitleSlide } from "./types";

/** Tayyor HTML taqdimot: `public/` dagi fayl, ko'rgich uni iframe'da boshqaradi. */
export interface HtmlDeckSource {
  kind: "html";
  slug: string;
  /** `public/` dagi HTML fayl yo'li. */
  src: string;
  /** Birinchi slaydning rasmi (16:9) — katalog kartasi uchun. */
  cover: string;
  /** Ko'rgich ramkasi va progress rangi uchun tema. */
  theme: DemoThemeId;
  kicker: string;
  title: string;
  subtitle?: string;
  slides: number;
}

/** Slaydlari ma'lumot sifatida berilgan taqdimot (`parseDeck` tekshiradi). */
export interface JsonDeckSource {
  kind: "json";
  slug: string;
  data: unknown;
}

export type DemoPresentationSource = HtmlDeckSource | JsonDeckSource;

export type DemoPresentation =
  { kind: "json"; slug: string; deck: Deck } | { kind: "html"; slug: string; deck: HtmlDeckSource };

export const DEMO_DECK_SLUGS = DEMO_PRESENTATIONS.map((source) => source.slug);

/** Demo hozircha faqat lokal: production'da `PRESENTATION_DEMO=1` bo'lmasa sahifa va kartalar yo'q. */
export function isDemoEnabled(): boolean {
  return process.env.NODE_ENV !== "production" || process.env.PRESENTATION_DEMO === "1";
}

function load(source: DemoPresentationSource): DemoPresentation {
  return source.kind === "html"
    ? { kind: "html", slug: source.slug, deck: source }
    : { kind: "json", slug: source.slug, deck: parseDeck(source.data) };
}

/** Slug bo'yicha taqdimot; yo'q bo'lsa `null`. JSON tuzilmasi buzilsa — xato otiladi. */
export function getDemoPresentation(slug: string): DemoPresentation | null {
  const source = DEMO_PRESENTATIONS.find((item) => item.slug === slug);
  return source ? load(source) : null;
}

/** Katalog kartasi: matnlar va muqova — birinchi slayd (rasm yoki jonli chiziladigan slayd). */
export interface DemoDeckSummary {
  slug: string;
  kicker?: string;
  title: string;
  subtitle?: string;
  slides: number;
  cover: { kind: "image"; src: string } | { kind: "slide"; deck: Deck };
}

export function listDemoDecks(): DemoDeckSummary[] {
  return DEMO_PRESENTATIONS.map((source) => {
    const item = load(source);
    if (item.kind === "html") {
      const { deck } = item;
      return {
        slug: item.slug,
        kicker: deck.kicker,
        title: deck.title,
        subtitle: deck.subtitle,
        slides: deck.slides,
        cover: { kind: "image", src: deck.cover },
      };
    }
    const { deck } = item;
    const first = deck.slides[0];
    const title =
      first?.status === "ok" && first.slide.layout === "title" ? (first.slide as TitleSlide) : null;
    return {
      slug: item.slug,
      kicker: title?.kicker,
      title: title?.title ?? deck.title,
      subtitle: title?.subtitle,
      slides: deck.slides.length,
      cover: { kind: "slide", deck },
    };
  });
}
