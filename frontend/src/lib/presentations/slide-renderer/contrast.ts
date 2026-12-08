/**
 * Ranglar va WCAG kontrasti (backend `deck/style.py` bilan bir xil formulalar). Ranglar `RRGGBB`
 * (`#` siz, API'dagidek) yoki `#RRGGBB`.
 */

/** Oddiy matn (WCAG AA). */
export const CONTRAST_TEXT = 4.5;
/** Katta matn: ≥ 24px yoki qalin ≥ 18.66px — slayd sarlavhalari, sanalar, raqamlar. */
export const CONTRAST_LARGE = 3;

export const DARK_TEXT = "1F2937";
export const LIGHT_TEXT = "FFFFFF";

type Rgb = [number, number, number];

const clean = (value: string) => value.replace(/^#/, "").toUpperCase();

export function isHex(value: string | null | undefined): value is string {
  return !!value && /^#?[0-9a-f]{6}$/i.test(value);
}

export function rgb(value: string): Rgb {
  const hex = clean(value);
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Rgb;
}

export function hexOf([r, g, b]: Rgb): string {
  return [r, g, b]
    .map((c) =>
      Math.round(Math.max(0, Math.min(1, c)) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")
    .toUpperCase();
}

export function luminance(value: string): number {
  const channel = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = rgb(value).map(channel) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG kontrast nisbati (1–21). */
export function contrastRatio(one: string, two: string): number {
  const [high, low] = [luminance(one), luminance(two)].sort((a, b) => b - a) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

/** `amount` — `other` ulushi (0 — `color`, 1 — `other`). */
export function mix(color: string, other: string, amount: number): string {
  const a = rgb(color);
  const b = rgb(other);
  return hexOf(a.map((x, i) => x + (b[i]! - x) * amount) as Rgb);
}

// --- HLS (Python `colorsys` bilan bir xil) ---

function toHls([r, g, b]: Rgb): [number, number, number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const light = (max + min) / 2;
  if (max === min) return [0, light, 0];
  const d = max - min;
  const s = light <= 0.5 ? d / (max + min) : d / (2 - max - min);
  const rc = (max - r) / d;
  const gc = (max - g) / d;
  const bc = (max - b) / d;
  let h = r === max ? bc - gc : g === max ? 2 + rc - bc : 4 + gc - rc;
  h = (((h / 6) % 1) + 1) % 1;
  return [h, light, s];
}

function fromHls(h: number, light: number, s: number): Rgb {
  if (s === 0) return [light, light, light];
  const m2 = light <= 0.5 ? light * (1 + s) : light + s - light * s;
  const m1 = 2 * light - m2;
  const v = (hue: number) => {
    hue = ((hue % 1) + 1) % 1;
    if (hue < 1 / 6) return m1 + (m2 - m1) * hue * 6;
    if (hue < 0.5) return m2;
    if (hue < 2 / 3) return m1 + (m2 - m1) * (2 / 3 - hue) * 6;
    return m1;
  };
  return [v(h + 1 / 3), v(h), v(h - 1 / 3)];
}

/** Yorqinlikni `[low, high]` oralig'iga keltiradi (backend `with_lightness`). */
export function withLightness(value: string, low: number, high: number): string {
  const [h, light, s] = toHls(rgb(value));
  return hexOf(fromHls(h, Math.min(Math.max(light, low), high), s));
}

/**
 * `fg` fonda (`bg`) yetarli kontrastli bo'lsa o'zi, aks holda to'q (`DARK_TEXT`) yoki oq —
 * qaysi biri kontrastliroq bo'lsa (ikkalasi ham yetmasa — qora yoki oq).
 */
export function readable(fg: string, bg: string, min: number): string {
  if (contrastRatio(fg, bg) >= min) return clean(fg);
  const best =
    contrastRatio(DARK_TEXT, bg) >= contrastRatio(LIGHT_TEXT, bg) ? DARK_TEXT : LIGHT_TEXT;
  if (contrastRatio(best, bg) >= min) return best;
  return contrastRatio("000000", bg) >= contrastRatio(LIGHT_TEXT, bg) ? "000000" : LIGHT_TEXT;
}

export const css = (value: string) => `#${clean(value)}`;

export function cssAlpha(value: string, alpha: number | null): string {
  if (alpha === null || alpha >= 100) return css(value);
  const [r, g, b] = rgb(value).map((c) => Math.round(c * 255));
  return `rgb(${r} ${g} ${b} / ${alpha}%)`;
}
