import * as yup from "yup";
import { WORD_LANGUAGES, WORD_LEVELS } from "@/lib/word-game/logic";

/** Admin so'z formasi. Xato qiymati — `admin.vocabulary.errors.*` kaliti. */
export const wordSchema = yup.object({
  language: yup.string().oneOf(WORD_LANGUAGES).required(),
  word: yup.string().trim().required("required").max(100, "tooLong"),
  translation: yup.string().trim().required("required").max(200, "tooLong"),
  level: yup.string().oneOf(WORD_LEVELS).required(),
  part_of_speech: yup.string().trim().max(40, "tooLong").default(""),
  hint: yup.string().trim().max(500, "tooLong").default(""),
  image: yup.string().default(""),
  is_active: yup.boolean().required(),
});

export type WordFormValues = yup.InferType<typeof wordSchema>;
