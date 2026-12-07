import * as yup from "yup";

/** «Taqdimot qo'shish» formasi (xabar kalitlari `templateDecks.admin.add.form.*`). */
export interface DeckFormValues {
  subject: string;
  grade: string;
  topic: string;
  source: "json" | "pdf";
  /** PPTX shablon id'si (JSON manba uchun). */
  templateId: string;
}

export const deckFormSchema = yup.object({
  subject: yup.string().required("required"),
  grade: yup.string().required("required"),
  topic: yup.string().trim().required("required").max(200, "topicTooLong"),
  source: yup.mixed<"json" | "pdf">().oneOf(["json", "pdf"]).required(),
  templateId: yup.string().when("source", {
    is: "json",
    then: (schema) => schema.required("required"),
    otherwise: (schema) => schema.default(""),
  }),
});
