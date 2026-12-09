import type { ElementDef } from "@/lib/presentations/slide-renderer/layout";

/** Element yorlig'i: `Karta 2` (takrorlanuvchi) yoki `Sarlavha`. `t` — `slideRenderer.layout`. */
export function elementLabel(t: (key: string) => string, def: ElementDef): string {
  const label = t(`elements.${def.labelKey}`);
  return def.index ? `${label} ${def.index}` : label;
}
