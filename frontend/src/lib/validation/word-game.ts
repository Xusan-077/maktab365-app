import * as yup from "yup";
import { WORD_COUNTS, WORD_LANGUAGES, WORD_LEVELS } from "@/lib/word-game/logic";
import { TEAM_NAME_MAX } from "./game-setup";

/** «So'z o'yini» sozlamalari. Xato qiymati — i18n kaliti (`wordGame.setup.errors.*`). */
export const wordGameSetupSchema = yup.object({
  language: yup.string().oneOf(WORD_LANGUAGES).required(),
  levels: yup.array(yup.string().oneOf(WORD_LEVELS).required()).min(1, "levelRequired").required(),
  count: yup.number().oneOf(WORD_COUNTS).required(),
  teamCount: yup.number().min(1).max(4).required(),
  teamNames: yup.array(yup.string().trim().max(TEAM_NAME_MAX, "teamName").default("")).required(),
});

export type WordGameSetupValues = yup.InferType<typeof wordGameSetupSchema>;
