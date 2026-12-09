import { queryOptions } from "@tanstack/react-query";
import { getTeacherPresentationsApi } from "./api";

export const teacherPresentationKeys = {
  root: ["teacher-presentations"] as const,
  list: () => ["teacher-presentations", "list"] as const,
  detail: (id: string) => ["teacher-presentations", "detail", id] as const,
};

export const teacherPresentationQueries = {
  list: () =>
    queryOptions({
      queryKey: teacherPresentationKeys.list(),
      queryFn: () => getTeacherPresentationsApi().list(),
      staleTime: 30_000,
    }),
  detail: (id: string) =>
    queryOptions({
      queryKey: teacherPresentationKeys.detail(id),
      queryFn: () => getTeacherPresentationsApi().get(id),
      staleTime: 30_000,
    }),
};
