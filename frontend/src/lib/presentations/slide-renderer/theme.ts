import type { components } from "@/lib/api/schema";
import { CONTRAST_LARGE, CONTRAST_TEXT, css, readable, withLightness } from "./contrast";

/** API'dagi shablon temasi (`PptxTemplate.html_theme`): backend PPTX renderer'i bilan bir xil. */
export type HtmlTheme = components["schemas"]["HtmlTheme"];
export type HtmlThemeKind = components["schemas"]["HtmlThemeKind"];
export type SlideBackground = "title" | "content";

/** 20 × 11.25" slayd pt'i → 1920 px sahna (1pt = 4/3 px). */
export const PT = 1920 / (20 * 72);

/** Kontrast tekshiruvida o'zgargan rang (admin ogohlantirishi uchun). */
export interface ColorFix {
  kind: SlideBackground;
  role: "heading" | "text" | "muted" | "accentText" | "onAccent";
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
  /** Ikkinchi accent (juftlikning ikkinchi tomoni: kamchilik, «keyin»); odatda shablondan hisoblanadi
   * — shuning uchun o'qiladigan qilinadi, lekin `fixes` ga yozilmaydi. */
  accent2: string;
  accent2Text: string;
  onAccent2: string;
}

export interface ResolvedKind {
  background: string | null;
  /** Matn hududi ichidagi fonning o'rtacha rangi (`#RRGGBB`): kontrast shunga qarab tekshiriladi. */
  surface: string;
  /** Matn hududi: chetlardan foizda. */
  safeArea: { left: number; top: number; right: number; bottom: number };
  headingFont: string;
  bodyFont: string;
  colors: SlideColors;
}

/** Shablonning qo'shimcha foni (titul va oddiy slayddan boshqa; masalan, Canva'ning 3–5-slaydi). */
export interface ResolvedExtra {
  /** `slide_<shablondagi slayd raqami>`: `slide_backgrounds` dagi `ref`. */
  id: string;
  number: number;
  background: string | null;
  /** Fonning o'rtacha rangi `#RRGGBB`. */
  surface: string;
}

export interface ResolvedTheme {
  title: ResolvedKind;
  content: ResolvedKind;
  extras: ResolvedExtra[];
  fixes: ColorFix[];
}

function resolveKind(kind: SlideBackground, part: HtmlThemeKind, fixes: ColorFix[]): ResolvedKind {
  // Matn kartasiz — to'g'ridan-to'g'ri slayd foni ustida: hamma rang fonga (`surface`) qarab
  // tekshiriladi. Shablonning karta ranglari (`card*`, `border`) HTML'da ishlatilmaydi.
  const { style, surface } = part;
  const accentText = style.tone === "light" ? style.text : withLightness(style.accent, 0.18, 0.42);
  const accent2Text =
    style.tone === "light" ? style.text : withLightness(style.accent2, 0.18, 0.42);

  const check = (role: ColorFix["role"], color: string, bg: string, min: number) => {
    const next = readable(color, bg, min);
    if (next !== color.toUpperCase()) fixes.push({ kind, role, from: color, to: next });
    return css(next);
  };

  return {
    background: part.background_url,
    surface: css(surface),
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
      accent2: css(style.accent2),
      accent2Text: css(readable(accent2Text, surface, CONTRAST_LARGE)),
      onAccent2: css(readable(style.on_accent, style.accent2, CONTRAST_LARGE)),
    },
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
    extras: (theme.extra_backgrounds ?? []).map((extra) => ({
      id: extra.id,
      number: extra.number,
      background: extra.background_url,
      surface: css(extra.surface),
    })),
    fixes,
  };
}

/**
 * Slaydning o'z foni (`slide_backgrounds`) bo'lsa: fon rangiga qarab matn ranglari qayta
 * tekshiriladi (matn 4.5, sarlavha/sana 3) — yetmasa to'q yoki oq rangga almashadi. Shrift va
 * accent o'zgarmaydi.
 */
export function adaptKind(kind: ResolvedKind, surface: string): ResolvedKind {
  const fit = (color: string, min: number) => css(readable(color, surface, min));
  const { colors } = kind;
  return {
    ...kind,
    surface: css(surface),
    colors: {
      ...colors,
      heading: fit(colors.heading, CONTRAST_LARGE),
      text: fit(colors.text, CONTRAST_TEXT),
      muted: fit(colors.muted, CONTRAST_TEXT),
      accentText: fit(colors.accentText, CONTRAST_LARGE),
      accent2Text: fit(colors.accent2Text, CONTRAST_LARGE),
    },
  };
}
