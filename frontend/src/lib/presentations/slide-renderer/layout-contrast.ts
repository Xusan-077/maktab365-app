/**
 * Maketdagi matn rangi va slayd foni kontrasti (admin ogohlantirishi). Faqat maketda aniq
 * berilgan rang (`style.color`) tekshiriladi: berilmaganida rang temadan keladi va `resolveTheme`
 * uni allaqachon fonga moslagan.
 */

import { contrastRatio, CONTRAST_TEXT, isHex } from "./contrast";
import { hasElementDefs, type SlideLayouts } from "./layout";
import { backgroundOf, type AnySlide } from "./slides";
import type { ResolvedTheme } from "./theme";

export interface ContrastIssue {
  type: string;
  key: string;
  ratio: number;
}

/** Slayd turi uchun fon (titul yoki oddiy): `backgroundOf` bilan bir xil. */
const kindOf = (type: string) => backgroundOf({ type } as AnySlide);

/** Matn va fon kontrasti `CONTRAST_TEXT` (WCAG AA, 4.5) dan past ko'rinadigan elementlar. */
export function contrastIssues(
  layouts: SlideLayouts | null | undefined,
  theme: Pick<ResolvedTheme, "title" | "content">,
): ContrastIssue[] {
  const issues: ContrastIssue[] = [];
  for (const [type, elements] of Object.entries(layouts ?? {})) {
    if (!hasElementDefs(type)) continue;
    const surface = theme[kindOf(type)].surface;
    for (const [key, element] of Object.entries(elements)) {
      const color = element.style?.color;
      if (!element.visible || !isHex(color) || !isHex(surface)) continue;
      const ratio = contrastRatio(color, surface);
      if (ratio < CONTRAST_TEXT) issues.push({ type, key, ratio });
    }
  }
  return issues;
}
