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
  };
  if (design.mode === "slides") {
    patch.title_slide = values.titleSlide;
    patch.content_slide = values.contentSlide;
  }
  return patch;
}

export { KINDS as DESIGN_KINDS };
