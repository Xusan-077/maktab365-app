import { array, boolean, mixed, object, string, type InferType } from "yup";
import { DIFFICULTIES, TEACHER_GAME_LIMITS } from "@/lib/teacher-games/types";

/**
 * Ustoz o'yini formasi (`/ustoz/oyinlarim/yangi`, `…/tahrirlash`). Xabar kalitlari —
 * `teacherGames.form.errors.*`. Savol shakli admin savolidagi bilan bir xil: 4 variant, 1 to'g'ri.
 */
const optionSchema = object({
  id: string().optional(),
  text: string()
    .trim()
    .required("optionRequired")
    .max(TEACHER_GAME_LIMITS.optionText, "optionTooLong"),
  isCorrect: boolean().required(),
});

const questionSchema = object({
  id: string().optional(),
  text: string()
    .trim()
    .required("questionRequired")
    .max(TEACHER_GAME_LIMITS.questionText, "questionTooLong"),
  image: string().default(""),
  imageUrl: string().nullable().default(null),
  difficulty: mixed<(typeof DIFFICULTIES)[number]>().oneOf(DIFFICULTIES).required(),
  options: array(optionSchema)
    .required()
    .length(TEACHER_GAME_LIMITS.options, "optionsCount")
    .test(
      "one-correct",
      "correctRequired",
      (options) => options.filter((option) => option.isCorrect).length === 1,
    ),
});

export const teacherGameFormSchema = object({
  title: string().trim().required("titleRequired").max(TEACHER_GAME_LIMITS.title, "titleTooLong"),
  questions: array(questionSchema)
    .required()
    .min(TEACHER_GAME_LIMITS.questionsMin, "questionsMin")
    .max(TEACHER_GAME_LIMITS.questionsMax, "questionsMax"),
});

export type TeacherGameFormValues = InferType<typeof teacherGameFormSchema>;
