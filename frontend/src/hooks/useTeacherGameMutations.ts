"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { getTeacherGamesApi } from "@/lib/teacher-games/api";
import { teacherGameKeys } from "@/lib/teacher-games/queries";
import type { TeacherGameInput, TeacherGameSummary } from "@/lib/teacher-games/types";

/** O'chirish: karta darrov yo'qoladi, xatoda qaytadi. */
export function useDeleteTeacherGame() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => getTeacherGamesApi().remove(id),
    onMutate: async (id) => {
      await client.cancelQueries({ queryKey: teacherGameKeys.list() });
      const previous = client.getQueryData<TeacherGameSummary[]>(teacherGameKeys.list());
      client.setQueryData<TeacherGameSummary[]>(teacherGameKeys.list(), (items) =>
        items?.filter((item) => item.id !== id),
      );
      return { previous };
    },
    onError: (_error, _id, context) =>
      client.setQueryData(teacherGameKeys.list(), context?.previous),
    onSettled: (_data, _error, id) => {
      client.removeQueries({ queryKey: teacherGameKeys.detail(id) });
      return client.invalidateQueries({ queryKey: teacherGameKeys.list() });
    },
  });
}

/** Yaratish yoki yangilash (`id` bo'lsa). */
export function useSaveTeacherGame(id?: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: TeacherGameInput) =>
      id ? getTeacherGamesApi().update(id, input) : getTeacherGamesApi().create(input),
    onSuccess: (game) => {
      client.setQueryData(teacherGameKeys.detail(game.id), game);
      return client.invalidateQueries({ queryKey: teacherGameKeys.list() });
    },
  });
}
