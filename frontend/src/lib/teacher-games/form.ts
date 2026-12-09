import type { TeacherGameFormValues } from "@/lib/validation/teacher-game";
import { TEACHER_GAME_LIMITS, type TeacherGame, type TeacherGameInput } from "./types";

type QuestionValues = TeacherGameFormValues["questions"][number];

export const blankQuestion = (): QuestionValues => ({
  text: "",
  image: "",
  imageUrl: null,
  difficulty: "medium",
  options: Array.from({ length: TEACHER_GAME_LIMITS.options }, (_, index) => ({
    text: "",
    isCorrect: index === 0,
  })),
});

/** Yangi o'yin: turi tanlanadi, minimal savollar soni bo'sh qoliplar bilan. */
export const newTeacherGameValues = (): TeacherGameFormValues => ({
  title: "",
  questions: Array.from({ length: TEACHER_GAME_LIMITS.questionsMin }, blankQuestion),
});

export function teacherGameToFormValues(game: TeacherGame): TeacherGameFormValues {
  return {
    title: game.title,
    questions: game.questions.map((question) => ({
      id: question.id,
      text: question.text,
      image: question.image ?? "",
      imageUrl: question.image_url,
      difficulty: question.difficulty,
      options: question.options.map((option) => ({
        id: option.id,
        text: option.text,
        isCorrect: option.is_correct ?? false,
      })),
    })),
  };
}

/** Forma → API (`snake_case`). */
export function formValuesToInput(values: TeacherGameFormValues): TeacherGameInput {
  return {
    title: values.title.trim(),
    questions: values.questions.map((question) => ({
      id: question.id,
      text: question.text.trim(),
      image: question.image || null,
      difficulty: question.difficulty,
      options: question.options.map((option) => ({
        id: option.id,
        text: option.text.trim(),
        is_correct: option.isCorrect,
      })),
    })),
  };
}
