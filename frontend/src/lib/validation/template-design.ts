import * as yup from "yup";
import type { TemplateDesign, TemplateDesignPatch } from "@/lib/template-decks/types";

/**
 * Yangi tizim shabloni sozlamasi formasi (xabar kalitlari
 * `templateDecks.admin.templates.design.errors.*`). Backend `deck/settings.py` bilan bir xil:
 * chetlar 0–80%, matn hududi eni va bo'yi kamida 20%.
 */
export const MIN_SIDE = 20;
const KINDS = ["title", "content"] as const;
export type DesignKind = (typeof KINDS)[number];

const edge = yup.number().typeError("number").required("number").min(0, "range").max(80, "range");

const edges = yup
  .object({ left: edge, top: edge, right: edge, bottom: edge })
  .test("room", "tooSmall", (value) =>
    value
      ? 100 - value.left - value.right >= MIN_SIDE && 100 - value.top - value.bottom >= MIN_SIDE
      : true,
  );

const tone = yup.mixed<"light" | "dark">().oneOf(["light", "dark"]).required();

/** Admin tanlaydigan ranglar (har slayd turi uchun); bo'sh satr — shablondan avtomatik. */
export const COLOR_ROLES = ["heading", "text", "card", "card_text", "border"] as const;
export type ColorRole = (typeof COLOR_ROLES)[number];
/** Karta chegarasi qalinligi (pt): 0 — chegarasiz. */
export const BORDER_WIDTHS = ["0", "1", "2", "3"] as const;

const optionalColor = yup
  .string()
  .matches(/^(#[0-9a-fA-F]{6})?$/, "color")
  .default("");
const kindColors = yup.object({
  heading: optionalColor,
  text: optionalColor,
  card: optionalColor,
  card_text: optionalColor,
  border: optionalColor,
});

export const templateDesignSchema = yup.object({
  title: edges.required(),
  content: edges.required(),
  titleTone: tone,
  contentTone: tone,
  /** Faqat `slides` rejimida (Canva): 1 dan `slide_count` gacha. */
  titleSlide: yup.number().typeError("number").integer("number").min(1, "slide").required(),
  contentSlide: yup.number().typeError("number").integer("number").min(1, "slide").required(),
  autoAccent: yup.boolean().required(),
  accent: yup
    .string()
    .matches(/^#[0-9a-fA-F]{6}$/, "color")
    .required(),
  /** Bo'sh satr — shablondagi shrift. */
  headingFont: yup.string().default(""),
  bodyFont: yup.string().default(""),
  colors: yup.object({ title: kindColors.required(), content: kindColors.required() }).required(),
  borderWidth: yup.mixed<(typeof BORDER_WIDTHS)[number]>().oneOf(BORDER_WIDTHS).required(),
});
export type TemplateDesignValues = yup.InferType<typeof templateDesignSchema>;

export const designFormValues = (design: TemplateDesign): TemplateDesignValues => ({
  title: { ...design.safe_area.title },
  content: { ...design.safe_area.content },
  titleTone: design.text_tone.title,
  contentTone: design.text_tone.content,
  titleSlide: design.title_slide ?? 1,
  contentSlide: design.content_slide ?? 2,
  autoAccent: false,
  accent: `#${design.accent ?? "2563EB"}`,
  headingFont: design.heading_font ?? "",
  bodyFont: design.body_font ?? "",
  colors: { title: colorValues(design, "title"), content: colorValues(design, "content") },
  borderWidth: nearestBorder(design.border_width ?? 0),
});

function colorValues(design: TemplateDesign, kind: DesignKind) {
  const colors = design.colors?.[kind];
  const pick = (role: ColorRole) => (colors?.[role] ? `#${colors[role]}` : "");
  return {
    heading: pick("heading"),
    text: pick("text"),
    card: pick("card"),
    card_text: pick("card_text"),
    border: pick("border"),
  };
}

function nearestBorder(width: number): (typeof BORDER_WIDTHS)[number] {
  return BORDER_WIDTHS.reduce((best, item) =>
    Math.abs(Number(item) - width) < Math.abs(Number(best) - width) ? item : best,
  );
}

const toHex = (value: string) => (value ? value.slice(1).toUpperCase() : null);
const kindPatch = (values: TemplateDesignValues["colors"]["title"]) => ({
  heading: toHex(values.heading),
  text: toHex(values.text),
  card: toHex(values.card),
  card_text: toHex(values.card_text),
  border: toHex(values.border),
});

/** Forma → `PATCH templates/{id}/`; avtomatik rang — `accent: null` (server qayta taxmin qiladi). */
export function designPatch(
  values: TemplateDesignValues,
  design: TemplateDesign,
): TemplateDesignPatch {
  const patch: TemplateDesignPatch = {
    safe_area: { title: values.title, content: values.content },
    text_tone: { title: values.titleTone, content: values.contentTone },
    accent: values.autoAccent ? null : values.accent.slice(1).toUpperCase(),
    heading_font: (values.headingFont || null) as TemplateDesignPatch["heading_font"],
    body_font: (values.bodyFont || null) as TemplateDesignPatch["body_font"],
    colors: { title: kindPatch(values.colors.title), content: kindPatch(values.colors.content) },
    border_width: Number(values.borderWidth),
  };
  if (design.mode === "slides") {
    patch.title_slide = values.titleSlide;
    patch.content_slide = values.contentSlide;
  }
  return patch;
}

export { KINDS as DESIGN_KINDS };
