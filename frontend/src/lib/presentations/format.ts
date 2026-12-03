/** Slayd sonlari: natija formati va glossary demo shabloni. */

import type { GlossaryDemo } from "./types";

/** Aniqlanmagan natija (0 ga bo'lish, manfiy ildiz…) shu belgi bilan ko'rsatiladi. */
export const UNDEFINED_VALUE = "—";

export function formatNumber(value: number, locale: string, maxDecimals = 4): string {
  if (!Number.isFinite(value)) return UNDEFINED_VALUE;
  // −0 ni 0 deb ko'rsatamiz (yaxlitlangandan keyin ham).
  const factor = 10 ** maxDecimals;
  const rounded = Math.round(value * factor) / factor || 0;
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: maxDecimals,
    useGrouping: Math.abs(rounded) >= 10_000,
  }).format(rounded);
}

export type ValueSign = "negative" | "zero" | "positive";

export function valueSign(value: number): ValueSign | null {
  if (!Number.isFinite(value)) return null;
  if (Math.abs(value) < 1e-12) return "zero";
  return value < 0 ? "negative" : "positive";
}

/** `{n}`, `{result}` va (berilsa `sign_labels`) `{sign}` o'rniga qiymat qo'yiladi. */
export function fillDemoTemplate(
  demo: Pick<GlossaryDemo, "template" | "sign_labels">,
  n: number,
  result: number,
  locale: string,
): string {
  const sign = valueSign(result);
  const signText = sign && demo.sign_labels ? demo.sign_labels[sign] : UNDEFINED_VALUE;
  return demo.template
    .replaceAll("{n}", formatNumber(n, locale))
    .replaceAll("{result}", formatNumber(result, locale))
    .replaceAll("{sign}", signText);
}

/** Slayder qadamiga keltirish (0.1 + 0.2 kabi suzuvchi xatolarsiz). */
export function snapToStep(value: number, min: number, step: number): number {
  const decimals = Math.min(10, (String(step).split(".")[1] ?? "").length);
  return Number((Math.round((value - min) / step) * step + min).toFixed(decimals));
}
