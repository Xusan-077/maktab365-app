import type { components } from "@/lib/api/schema";
import {
  CONTRAST_LARGE,
  CONTRAST_TEXT,
  css,
  cssAlpha,
  mix,
  readable,
  withLightness,
} from "./contrast";

/** API'dagi shablon temasi (`PptxTemplate.html_theme`): backend PPTX renderer'i bilan bir xil. */
export type HtmlTheme = components["schemas"]["HtmlTheme"];
export type HtmlThemeKind = components["schemas"]["HtmlThemeKind"];
export type SlideBackground = "title" | "content";

/** 20 × 11.25" slayd pt'i → 1920 px sahna (1pt = 4/3 px). */
export const PT = 1920 / (20 * 72);

/** Kontrast tekshiruvida o'zgargan rang (admin ogohlantirishi uchun). */
export interface ColorFix {
  kind: SlideBackground;
  role:
    | "heading"
    | "text"
    | "muted"
    | "accentText"
    | "onAccent"
    | "cardText"
    | "cardMuted"
    | "cardAccent";
  from: string;
  to: string;
}

export interface SlideColors {
  heading: string;
  text: string;
  muted: string;
  accent: string;
  /** Fonda ajratilgan matn (sana): to'q ohangda to'qlashgan accent. */
  accentText: string;
  onAccent: string;
  /** Karta foni (CSS, shaffoflik bilan). */
  card: string;
  cardText: string;
  cardMuted: string;
  /** Karta ichidagi ajratilgan rang (katta raqam, so'z). */
  cardAccent: string;
  border: string | null;
}

export interface ResolvedKind {
  background: string | null;
  /** Matn hududi: chetlardan foizda. */
  safeArea: { left: number; top: number; right: number; bottom: number };
  headingFont: string;
  bodyFont: string;
  colors: SlideColors;
  borderPx: number;
}

export interface ResolvedTheme {
  title: ResolvedKind;
  content: ResolvedKind;
  fixes: ColorFix[];
}

function resolveKind(kind: SlideBackground, part: HtmlThemeKind, fixes: ColorFix[]): ResolvedKind {
  const { style, surface } = part;
  // Yarim shaffof karta foni ostidagi fon bilan aralashadi — matn shu rangda o'qiladi.
  const cardSolid =
    style.card_alpha !== null && style.card_alpha < 100
      ? mix(style.card, surface, 1 - style.card_alpha / 100)
      : style.card;
  const accentText = style.tone === "light" ? style.text : withLightness(style.accent, 0.18, 0.42);

  const check = (role: ColorFix["role"], color: string, bg: string, min: number) => {
    const next = readable(color, bg, min);
    if (next !== color.toUpperCase()) fixes.push({ kind, role, from: color, to: next });
    return css(next);
  };

  return {
    background: part.background_url,
    safeArea: part.safe_area,
    headingFont: style.heading_font,
    bodyFont: style.body_font,
    colors: {
      heading: check("heading", style.heading || style.text, surface, CONTRAST_LARGE),
      text: check("text", style.text, surface, CONTRAST_TEXT),
      muted: check("muted", style.muted, surface, CONTRAST_TEXT),
      accent: css(style.accent),
      accentText: check("accentText", accentText, surface, CONTRAST_LARGE),
      onAccent: check("onAccent", style.on_accent, style.accent, CONTRAST_LARGE),
      card: cssAlpha(style.card, style.card_alpha),
      cardText: check("cardText", style.card_text, cardSolid, CONTRAST_TEXT),
      cardMuted: check("cardMuted", style.card_muted, cardSolid, CONTRAST_TEXT),
      cardAccent: check("cardAccent", style.accent, cardSolid, CONTRAST_LARGE),
      border: style.border && style.border_pt > 0 ? css(style.border) : null,
    },
    borderPx: style.border && style.border_pt > 0 ? style.border_pt * PT : 0,
  };
}

/**
 * API temasi → renderer temasi: ranglar WCAG bo'yicha tekshiriladi (matn 4.5, katta sarlavha,
 * sana va raqam 3) — yetmasa to'q yoki oq rangga almashadi va `fixes` ga yoziladi.
 */
export function resolveTheme(theme: HtmlTheme): ResolvedTheme {
  const fixes: ColorFix[] = [];
  return {
    title: resolveKind("title", theme.title, fixes),
    content: resolveKind("content", theme.content, fixes),
    fixes,
  };
}
