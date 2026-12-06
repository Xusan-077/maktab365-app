/**
 * Slayd fonining shablonlari — har fanning (tema) O'Z yagona interaktiv foni. Shablon temadan
 * aniqlanadi: taqdimot JSON'ida alohida tanlanmaydi va ko'rgichda almashtirilmaydi.
 *
 * - `math-grid` — katak to'r, parabola va suzuvchi formulalar;
 * - `bio-cells` — suzuvchi hujayralar va DNK spirali;
 * - `history-collage` — qog'oz kollaj (kraft, qora qog'oz, gazeta, polaroid, skotch): canvas emas, DOM
 *   (`backgrounds/CollageBg`, geometriya — `collage.ts`);
 * - `geo-relief` — relyef izogipsalari, globus va kompas.
 *
 * Effektlar faqat fonda: kontent (sarlavha, kartalar) harakatlanmaydi.
 */

import type { DemoThemeId } from "./theme";

export const BG_TEMPLATES = ["math-grid", "bio-cells", "history-collage", "geo-relief"] as const;
export type BgTemplateId = (typeof BG_TEMPLATES)[number];
/** Canvas dvigateli bilan chiziladigan shablonlar (kollajdan tashqari hammasi). */
export type CanvasTemplateId = Exclude<BgTemplateId, "history-collage">;

/** Tema (fan) → uning yagona fon shabloni. */
export const THEME_BG_TEMPLATE: Record<DemoThemeId, BgTemplateId> = {
  math: "math-grid",
  bio: "bio-cells",
  history: "history-collage",
  geo: "geo-relief",
};

export function bgTemplate(theme: DemoThemeId): BgTemplateId {
  return THEME_BG_TEMPLATE[theme];
}

/**
 * Effekt kuchi: title/end — to'liq, kontent slaydlari — sokinroq (kartalar o'qilishi uchun).
 * 0.55…1 oralig'ida; shablon bu qiymatga silliq o'tadi va bezaklarini shunga qarab joylashtiradi.
 */
export const CONTENT_INTENSITY = 0.55;

export function bgIntensity(layout: string): number {
  return layout === "title" || layout === "end" ? 1 : CONTENT_INTENSITY;
}

/** Intensivlikdan «title'lik darajasi» (0 — kontent slaydi, 1 — title/end): bezaklar joyi uchun. */
export function richness(intensity: number): number {
  return Math.max(0, Math.min(1, (intensity - CONTENT_INTENSITY) / (1 - CONTENT_INTENSITY)));
}
