"use client";

import { useQuery } from "@tanstack/react-query";
import { quizQueries } from "@/lib/quiz/api";
import { useAuth } from "./useAuth";

/** O'quvchining jami XP'si (faqat kirganda so'raladi). */
export function useXp() {
  const { signedIn } = useAuth();
  return useQuery({ ...quizQueries.xp(), enabled: signedIn });
}
