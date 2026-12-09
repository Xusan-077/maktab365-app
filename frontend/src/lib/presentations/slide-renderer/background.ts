/**
 * Slayd turi foni (`PptxTemplate.slide_backgrounds`): `{tur: {mode, …, overlay}}`. Maket
 * elementlaridan (`slide_layouts`) alohida saqlanadi, lekin muharrirda va rendererda birga
 * ishlaydi. Fon yo'q turlar shablonning o'z fonini (titul yoki oddiy slayd) chizadi — eski
 * shablonlar o'zgarmaydi. Server shaklni `deck/layouts.py` `clean_backgrounds` da tekshiradi;
 * `backgroundSurface` o'sha faylning `background_surface` si bilan bir xil.
 */

import type { CSSProperties } from "react";
import { css, CONTRAST_TEXT, isHex, mix, readable } from "./contrast";
import { backgroundOf, type AnySlide } from "./slides";
import type { ResolvedTheme, SlideBackground } from "./theme";

/** Fon tanlash uchun kerak qismi: `extras` bo'lmasa (eski/qisqa tema) faqat titul va oddiy fon. */
export type ThemeLike = Pick<ResolvedTheme, "title" | "content"> & {
  extras?: ResolvedTheme["extras"];
};

/** Shablon fonlari: `title`, `content` va qo'shimcha slayd fonlari. */
export const themeRefs = (theme: ThemeLike): string[] => [
  "title",
  "content",
  ...(theme.extras ?? []).map((extra) => extra.id),
];

/** `ref` nomli shablon foni (rasm manzili va o'rtacha rang); shablonda yo'q bo'lsa `null`. */
export function themeSource(
  theme: ThemeLike,
  ref: string,
): { background: string | null; surface: string } | null {
  if (ref === "title" || ref === "content") return theme[ref];
  return theme.extras?.find((extra) => extra.id === ref) ?? null;
}

export type BackgroundMode = "template" | "image" | "color" | "gradient";
export type BackgroundFit = "cover" | "contain";

export interface BackgroundOverlay {
  /** `#RRGGBB`. */
  color: string;
  /** 0–1. */
  opacity: number;
}

interface TemplateBackground {
  mode: "template";
  /** `title`, `content` yoki shablonning qo'shimcha foni (`slide_<raqam>`). */
  ref: string;
}
interface ImageBackground {
  mode: "image";
  /** Saqlash yo'li (`images/…webp`); server `url` ni o'zi qo'shadi. */
  path: string;
  url?: string | null;
  fit: BackgroundFit;
  /** Rasmning o'rtacha rangi (`#RRGGBB`): kontrast shunga qarab hisoblanadi. */
  surface?: string;
}
interface ColorBackground {
  mode: "color";
  color: string;
}
interface GradientBackground {
  mode: "gradient";
  from: string;
  to: string;
  /** CSS `linear-gradient` burchagi (0 — pastdan yuqoriga, 90 — chapdan o'ngga, 180 — tepadan pastga). */
  angle: number;
}

export type TypeBackground = (
  TemplateBackground | ImageBackground | ColorBackground | GradientBackground
) & { overlay?: BackgroundOverlay };

export type SlideBackgrounds = Record<string, TypeBackground>;

export const OVERLAY_MAX = 0.9;
export const DEFAULT_GRADIENT_ANGLE = 180;

/** Shu tur uchun o'z foni saqlangan. */
export function hasSavedBackground(
  type: string,
  backgrounds: SlideBackgrounds | null | undefined,
): boolean {
  return !!backgrounds?.[type];
}

/** O'z foni bor (saqlangan) turlar. */
export const backgroundTypes = (backgrounds: SlideBackgrounds | null | undefined): string[] =>
  Object.keys(backgrounds ?? {}).filter((type) => hasSavedBackground(type, backgrounds));

/** Slayd turining odatiy fon turi (`title` yoki `content`). */
export const kindOfType = (type: string): SlideBackground => backgroundOf({ type } as AnySlide);

const hex = (value: string) => value.replace(/^#/, "").toUpperCase();

/**
 * Fonning (ustidagi qoraytirish qatlami bilan) o'rtacha rangi `#RRGGBB`. Aniqlab bo'lmasa
 * (`surface`siz rasm) — `null`: slayd turining odatiy foni olinadi. Gradient — ikki chetning
 * o'rtachasi.
 */
export function backgroundSurface(
  bg: TypeBackground | null | undefined,
  theme: ThemeLike,
): string | null {
  if (!bg) return null;
  let base: string | null = null;
  if (bg.mode === "template") {
    const source = themeSource(theme, bg.ref);
    base = source ? hex(source.surface) : null;
  } else if (bg.mode === "color") base = hex(bg.color);
  else if (bg.mode === "gradient") base = mix(hex(bg.from), hex(bg.to), 0.5);
  else if (isHex(bg.surface)) base = hex(bg.surface);
  if (!base) return null;
  if (bg.overlay) base = mix(base, hex(bg.overlay.color), bg.overlay.opacity);
  return css(base);
}

/** Turning haqiqiy fon rangi: o'z foni bo'lsa shuning, aks holda odatiy fonning `surface` i. */
export function surfaceOfType(
  type: string,
  theme: ThemeLike,
  backgrounds: SlideBackgrounds | null | undefined,
): string {
  return backgroundSurface(backgrounds?.[type], theme) ?? css(theme[kindOfType(type)].surface);
}

export interface ResolvedBackground {
  /** Asosiy fon (rang/gradient/rasm) uchun CSS. */
  style: CSSProperties;
  overlay: BackgroundOverlay | null;
  /** Fonning o'rtacha rangi (`#RRGGBB`) — matn kontrasti shunga qarab tekshiriladi. */
  surface: string;
}

/**
 * Saqlangan fon → chizish uchun CSS. Rasm manzili bo'lmasa (yuklanmagan) — `null`, ya'ni
 * odatiy fon chiziladi.
 */
export function resolveBackground(
  bg: TypeBackground | null | undefined,
  theme: ThemeLike,
  fallbackSurface?: string,
): ResolvedBackground | null {
  if (!bg) return null;
  const surface = backgroundSurface(bg, theme) ?? fallbackSurface;
  if (!surface) return null;
  const overlay = bg.overlay && bg.overlay.opacity > 0 ? bg.overlay : null;
  const flat = (color: string): CSSProperties => ({ backgroundColor: color });

  switch (bg.mode) {
    case "color":
      return { style: flat(css(bg.color)), overlay, surface };
    case "gradient":
      return {
        style: {
          backgroundColor: css(bg.from),
          backgroundImage: `linear-gradient(${bg.angle}deg, ${css(bg.from)}, ${css(bg.to)})`,
        },
        overlay,
        surface,
      };
    case "image": {
      if (!bg.url) return null;
      return {
        style: {
          backgroundColor: isHex(bg.surface) ? css(bg.surface) : css(fallbackSurface ?? surface),
          backgroundImage: `url("${bg.url}")`,
          backgroundSize: bg.fit,
          backgroundRepeat: "no-repeat",
          backgroundPosition: "center",
        },
        overlay,
        surface,
      };
    }
    case "template": {
      const source = themeSource(theme, bg.ref);
      if (!source) return null; // shablonda bunday fon yo'q — turning odatiy foni
      return {
        style: {
          backgroundColor: "#FFFFFF",
          backgroundImage: source.background ? `url("${source.background}")` : undefined,
          backgroundSize: "cover",
          backgroundPosition: "center",
        },
        overlay,
        surface,
      };
    }
  }
}

/** Fon turini almashtirganda boshlang'ich qiymat (admin ko'rgan rang saqlanib qoladi). */
export function backgroundFor(
  mode: BackgroundMode,
  previous: TypeBackground | undefined,
  kind: SlideBackground,
  theme: ThemeLike,
): TypeBackground {
  const overlay = previous?.overlay;
  const surface = hex(theme[kind].surface);
  const keep = overlay ? { overlay } : {};
  switch (mode) {
    case "template":
      return { mode, ref: kind, ...keep };
    case "color":
      return { mode, color: previous?.mode === "color" ? previous.color : css(surface), ...keep };
    case "gradient":
      return {
        mode,
        from: previous?.mode === "gradient" ? previous.from : css(surface),
        to: previous?.mode === "gradient" ? previous.to : css(mix(surface, "000000", 0.45)),
        angle: previous?.mode === "gradient" ? previous.angle : DEFAULT_GRADIENT_ANGLE,
        ...keep,
      };
    case "image":
      // Rasm yuklanmaguncha saqlanadigan qiymat yo'q: muharrir faqat yuklangach qo'yadi.
      return previous?.mode === "image" ? previous : { mode, path: "", fit: "cover", ...keep };
  }
}

/** Boshqa shablon fonlarini nusxalash: `types` dagi turlar `source` dan olinib ustiga yoziladi. */
export function mergeBackgrounds(
  target: SlideBackgrounds,
  source: SlideBackgrounds | null | undefined,
  types: readonly string[],
  /** Joriy shablonda bor fon nomlari (`themeRefs`): manbadagi, bu yerda yo'q fon slaydi
   * (masalan `slide_5`) turning odatiy foniga almashadi. Berilmasa tekshirilmaydi. */
  refs?: readonly string[],
): SlideBackgrounds {
  const next = { ...target };
  for (const type of types) {
    if (!hasSavedBackground(type, source)) continue;
    const copy = structuredClone(source![type]!);
    if (copy.mode === "template" && refs && !refs.includes(copy.ref)) copy.ref = kindOfType(type);
    next[type] = copy;
  }
  return next;
}

/** Nusxalanayotgan turlar ichida o'z rasmli fon bor (rasm havolasi ko'chadi — ogohlantiriladi). */
export function imageBackgroundTypes(
  source: SlideBackgrounds | null | undefined,
  types: readonly string[],
): string[] {
  return types.filter((type) => source?.[type]?.mode === "image");
}

/** Serverga yuboriladigan ko'rinish: API qo'shgan `url` va yuklanmagan (bo'sh) rasm olib tashlanadi. */
export function toPayload(backgrounds: SlideBackgrounds): SlideBackgrounds {
  const out: SlideBackgrounds = {};
  for (const [type, bg] of Object.entries(backgrounds)) {
    if (bg.mode === "image") {
      if (!bg.path) continue;
      const { url: _url, ...rest } = bg;
      void _url;
      out[type] = rest;
    } else out[type] = bg;
  }
  return out;
}

/** Matn rangini fonda o'qiladigan qilib suradi (mavjud `readable` mantig'i). */
export const readableOn = (color: string, surface: string): string =>
  css(readable(color, surface, CONTRAST_TEXT));
