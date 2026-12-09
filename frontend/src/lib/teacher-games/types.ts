import type { components } from "@/lib/api/schema";

type Schemas = components["schemas"];

export type TeacherGame = Schemas["TeacherGame"];
export type TeacherGameSummary = Schemas["TeacherGameList"];
export type TeacherGameInput = Schemas["TeacherGameRequest"];
export type Difficulty = Schemas["DifficultyEnum"];

export const DIFFICULTIES = ["easy", "medium", "hard"] as const satisfies readonly Difficulty[];

/** Backend chegaralari (`apps/teacher_games/models.py`) bilan bir xil. */
export const TEACHER_GAME_LIMITS = {
  title: 120,
  questionText: 500,
  optionText: 200,
  options: 4,
  /** Eng kam savol (admin o'yin mavzusidagi kabi): `questions_min_8`. */
  questionsMin: 8,
  questionsMax: 100,
} as const;
