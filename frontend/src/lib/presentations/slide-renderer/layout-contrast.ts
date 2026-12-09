/**
 * Maketdagi matn rangi va slayd foni kontrasti (admin ogohlantirishi). Faqat maketda aniq
 * berilgan rang (`style.color`) tekshiriladi: berilmaganida rang temadan keladi va
 * `resolveTheme` / `adaptKind` uni allaqachon fonga moslagan. Slayd turining o'z foni bo'lsa
 * (`slide_backgrounds`) kontrast shu fonning yorqinligiga qarab hisoblanadi.
 */

import { backgroundSurface, kindOfType, type SlideBackgrounds, type ThemeLike } from "./background";
import { contrastRatio, CONTRAST_TEXT, css, isHex, readable } from "./contrast";
import { hasElementDefs, type SlideLayouts } from "./layout";

export interface ContrastIssue {
  type: string;
  key: string;
  ratio: number;
}

type ThemeSurfaces = ThemeLike;

const surfaceOf = (
  type: string,
  theme: ThemeSurfaces,
  backgrounds: SlideBackgrounds | null | undefined,
): string => backgroundSurface(backgrounds?.[type], theme) ?? theme[kindOfType(type)].surface;

/** Matn va fon kontrasti `CONTRAST_TEXT` (WCAG AA, 4.5) dan past ko'rinadigan elementlar. */
export function contrastIssues(
  layouts: SlideLayouts | null | undefined,
  theme: ThemeSurfaces,
  backgrounds?: SlideBackgrounds | null,
): ContrastIssue[] {
  const issues: ContrastIssue[] = [];
  for (const [type, elements] of Object.entries(layouts ?? {})) {
    if (!hasElementDefs(type)) continue;
    const surface = surfaceOf(type, theme, backgrounds);
    for (const [key, element] of Object.entries(elements)) {
      const color = element.style?.color;
      if (!element.visible || !isHex(color) || !isHex(surface)) continue;
      const ratio = contrastRatio(color, surface);
      if (ratio < CONTRAST_TEXT) issues.push({ type, key, ratio });
    }
  }
  return issues;
}

/**
 * «Matn rangini fonga moslash»: kontrasti past elementlarning rangi fonda o'qiladigan eng yaqin
 * rangga almashtiriladi (backend `readable_color` mantig'i: to'q yoki oq). Boshqa elementlar va
 * qolgan uslub o'zgarmaydi.
 */
export function fixContrast(
  layouts: SlideLayouts,
  theme: ThemeSurfaces,
  backgrounds?: SlideBackgrounds | null,
): SlideLayouts {
  const issues = contrastIssues(layouts, theme, backgrounds);
  if (issues.length === 0) return layouts;
  const next: SlideLayouts = { ...layouts };
  for (const { type, key } of issues) {
    const element = next[type]![key]!;
    const surface = surfaceOf(type, theme, backgrounds);
    next[type] = {
      ...next[type],
      [key]: {
        ...element,
        style: {
          ...element.style,
          color: css(readable(element.style!.color!, surface, CONTRAST_TEXT)),
        },
      },
    };
  }
  return next;
}
