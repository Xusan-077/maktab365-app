import { number, object, string, type InferType } from "yup";

/** Backend bilan bir xil (`apps/games/models.py` `TOPIC_TITLE_MAX`). */
export const GAME_TOPIC_TITLE_MAX = 200;

/**
 * Erkin o'yin mavzusi: nom va sinf majburiy, fan ixtiyoriy (bo'sh — fansiz).
 * Xabar kalitlari — `admin.games.create.errors.*`.
 */
export const freeTopicSchema = object({
  title: string().trim().required("title").max(GAME_TOPIC_TITLE_MAX, "title"),
  grade: number()
    .transform((value) => (Number.isFinite(value) ? value : undefined))
    .required("grade")
    .min(1, "grade")
    .max(11, "grade"),
  subject: string().default(""),
});

export type FreeTopicValues = InferType<typeof freeTopicSchema>;
