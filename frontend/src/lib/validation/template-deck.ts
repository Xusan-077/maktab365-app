import * as yup from "yup";

/**
 * «Taqdimot qo'shish» formasi (xabar kalitlari `templateDecks.admin.add.form.*`). Fan, sinf va
 * mavzu nomi tanlangan darslik mavzusidan olinadi (`DeckChapterField`, forma tashqarisida).
 */
export interface DeckFormValues {
  source: "json" | "pdf";
  /** PPTX shablon id'si (JSON manba uchun). */
  templateId: string;
}

export const deckFormSchema = yup.object({
  source: yup.mixed<"json" | "pdf">().oneOf(["json", "pdf"]).required(),
  templateId: yup.string().when("source", {
    is: "json",
    then: (schema) => schema.required("required"),
    otherwise: (schema) => schema.default(""),
  }),
});
