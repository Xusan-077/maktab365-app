import { queryOptions } from "@tanstack/react-query";
import { getTeacherGamesApi } from "./api";

export const teacherGameKeys = {
  root: ["teacher-games"] as const,
  list: () => ["teacher-games", "list"] as const,
  detail: (id: string) => ["teacher-games", "detail", id] as const,
};

export const teacherGameQueries = {
  list: () =>
    queryOptions({
      queryKey: teacherGameKeys.list(),
      queryFn: () => getTeacherGamesApi().list(),
      staleTime: 30_000,
    }),
  detail: (id: string) =>
    queryOptions({
      queryKey: teacherGameKeys.detail(id),
      queryFn: () => getTeacherGamesApi().get(id),
      staleTime: 30_000,
    }),
};
