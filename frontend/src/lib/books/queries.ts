import { queryOptions } from "@tanstack/react-query";
import { retryUnlessClientError } from "@/lib/api/retry";
import { getBooksApi, getMyBooksApi } from "./api";

export const bookKeys = {
  root: ["books"] as const,
  fileUrl: (id: string) => ["books", "file-url", id] as const,
  progress: (id: string) => ["books", "progress", id] as const,
  progressList: () => ["books", "progress", "all"] as const,
  bookmarks: (id: string) => ["books", "bookmarks", id] as const,
};

export const bookQueries = {
  /** Imzolangan URL: har ochilishda yangi olinadi, keshlanmaydi. */
  fileUrl: (id: string) =>
    queryOptions({
      queryKey: bookKeys.fileUrl(id),
      queryFn: () => getBooksApi().fileUrl(id),
      staleTime: 0,
      gcTime: 0,
      retry: retryUnlessClientError,
    }),
  progress: (id: string) =>
    queryOptions({
      queryKey: bookKeys.progress(id),
      queryFn: () => getMyBooksApi().progress(id),
      retry: retryUnlessClientError,
    }),
  progressList: () =>
    queryOptions({
      queryKey: bookKeys.progressList(),
      queryFn: () => getMyBooksApi().progressList(),
      retry: retryUnlessClientError,
    }),
  bookmarks: (id: string) =>
    queryOptions({
      queryKey: bookKeys.bookmarks(id),
      queryFn: () => getMyBooksApi().bookmarks(id),
      retry: retryUnlessClientError,
    }),
};
