/**
 * PPTX shablon qoidalari (backend `pptx_rules.LAYOUT_RULES` bilan bir xil; kontrakt
 * `contracts/fixtures/pptx-template-rules.json`): maket nomi = slayd turi, matn joylari —
 * Selection Pane'dagi nomlar. Qoida hujjati: `docs/pptx-templates.md`.
 */
const items = ["item_1", "item_2", "item_3", "item_4"];
const stats = [1, 2, 3, 4].flatMap((n) => [`stat_${n}_value`, `stat_${n}_label`]);

export const PPTX_LAYOUTS: Record<string, { required: string[]; optional: string[] }> = {
  title: { required: ["title"], optional: ["subtitle"] },
  plan: { required: items, optional: ["title"] },
  definition: { required: ["term", "text"], optional: [] },
  points: { required: ["title", ...items], optional: [] },
  facts: { required: ["title", ...stats], optional: [] },
  table: { required: ["title", "table"], optional: [] },
  quiz: {
    required: ["question", "option_1", "option_2", "option_3", "option_4"],
    optional: ["answer"],
  },
  summary: { required: items, optional: ["title"] },
};

/** Shablon tanlovi qiymati: kod shabloni `geografiya`, PPTX — `pptx:<uuid>`. */
export const PPTX_PREFIX = "pptx:";
export const pptxValue = (id: string) => `${PPTX_PREFIX}${id}`;
export const pptxIdOf = (value: string): string | null =>
  value.startsWith(PPTX_PREFIX) ? value.slice(PPTX_PREFIX.length) : null;

export type TemplateErrorMessage =
  | { key: "layout_missing"; values: { layout: string } }
  | { key: "placeholder_missing"; values: { layout: string; name: string } }
  | { key: "invalid_file" | "unsafe_archive" | "file_too_large"; values: Record<string, never> }
  | { key: "unknown"; values: { code: string } };

const SIMPLE = new Set(["invalid_file", "unsafe_archive", "file_too_large"]);

/** Backend kodi (`placeholder_missing:points:item_3`) → i18n kaliti va qiymatlari. */
export function templateErrorMessage(code: string): TemplateErrorMessage {
  const [key, layout = "", name = ""] = code.split(":");
  if (key === "layout_missing" && layout) return { key, values: { layout } };
  if (key === "placeholder_missing" && layout && name) return { key, values: { layout, name } };
  if (SIMPLE.has(key) && !layout) {
    return { key: key as "invalid_file", values: {} };
  }
  return { key: "unknown", values: { code } };
}
