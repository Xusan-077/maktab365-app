import type { GameTopicListParams } from "./game-topics";
import { queryOptions } from "@tanstack/react-query";
import { getAdminApi } from "./api";
import type {
  AdminOverviewPeriod,
  BookListParams,
  BooksDashboardPeriod,
  GameDashboardPeriod,
  SupportListParams,
  UserListParams,
  UsersDashboardPeriod,
} from "./types";

/** Sidebar'dagi yangi xabarlar soni shu oraliqda yangilanadi. */
const SUMMARY_REFRESH_MS = 60_000;

/** Admin so'rovlari bitta `admin` ildizi ostida: yozuvdan keyin hammasini bir chaqiruvda yangilash mumkin. */
export const ADMIN_ROOT_KEY = ["admin"] as const;

export const adminKeys = {
  dashboard: () => [...ADMIN_ROOT_KEY, "dashboard"] as const,
  overview: (days: number) => [...ADMIN_ROOT_KEY, "overview", days] as const,
  booksDashboard: (days: number) => [...ADMIN_ROOT_KEY, "books-dashboard", days] as const,
  gameDashboard: (days: number) => [...ADMIN_ROOT_KEY, "game-dashboard", days] as const,
  gameDashboardTopics: (days: number, grade: number, book: string | null) =>
    [...ADMIN_ROOT_KEY, "game-dashboard", days, "topics", grade, book] as const,
  subjects: () => [...ADMIN_ROOT_KEY, "subjects"] as const,
  pdfBooks: (params: BookListParams) => [...ADMIN_ROOT_KEY, "pdf-books", params] as const,
  support: (params: SupportListParams) => [...ADMIN_ROOT_KEY, "support", params] as const,
  supportSummary: () => [...ADMIN_ROOT_KEY, "support", "summary"] as const,
  pdfBook: (id: string) => [...ADMIN_ROOT_KEY, "pdf-book", id] as const,
  users: (params: UserListParams) => [...ADMIN_ROOT_KEY, "users", params] as const,
  usersDashboard: (days: number) => [...ADMIN_ROOT_KEY, "users-dashboard", days] as const,
  topicQuestions: (topicId: string) => [...ADMIN_ROOT_KEY, "topic-questions", topicId] as const,
  gameTopics: (params: GameTopicListParams) => [...ADMIN_ROOT_KEY, "game-topics", params] as const,
  gameTopicsAll: () => [...ADMIN_ROOT_KEY, "game-topics"] as const,
  gameTopic: (id: string) => [...ADMIN_ROOT_KEY, "game-topic", id] as const,
};

export const adminQueries = {
  dashboard: () =>
    queryOptions({ queryKey: adminKeys.dashboard(), queryFn: () => getAdminApi().dashboard() }),
  overview: (days: AdminOverviewPeriod) =>
    queryOptions({
      queryKey: adminKeys.overview(days),
      queryFn: () => getAdminApi().overview(days),
    }),
  booksDashboard: (days: BooksDashboardPeriod) =>
    queryOptions({
      queryKey: adminKeys.booksDashboard(days),
      queryFn: () => getAdminApi().booksDashboard(days),
    }),
  gameDashboard: (days: GameDashboardPeriod) =>
    queryOptions({
      queryKey: adminKeys.gameDashboard(days),
      queryFn: () => getAdminApi().gameDashboard(days),
      placeholderData: (previous) => previous,
    }),
  /** Qamrovdagi darslik mavzulari — faqat darslik ochilganda so'raladi. */
  gameDashboardTopics: (days: GameDashboardPeriod, grade: number, book: string | null) =>
    queryOptions({
      queryKey: adminKeys.gameDashboardTopics(days, grade, book),
      queryFn: () => getAdminApi().gameDashboardTopics(days, grade, book),
    }),
  subjects: () =>
    queryOptions({
      queryKey: adminKeys.subjects(),
      queryFn: () => getAdminApi().subjects(),
      staleTime: 5 * 60_000,
    }),
  pdfBooks: (params: BookListParams) =>
    queryOptions({
      queryKey: adminKeys.pdfBooks(params),
      queryFn: () => getAdminApi().pdfBooks(params),
      placeholderData: (previous) => previous,
    }),
  pdfBook: (id: string) =>
    queryOptions({ queryKey: adminKeys.pdfBook(id), queryFn: () => getAdminApi().pdfBook(id) }),
  support: (params: SupportListParams) =>
    queryOptions({
      queryKey: adminKeys.support(params),
      queryFn: () => getAdminApi().supportMessages(params),
      placeholderData: (previous) => previous,
    }),
  supportSummary: () =>
    queryOptions({
      queryKey: adminKeys.supportSummary(),
      queryFn: () => getAdminApi().supportSummary(),
      refetchInterval: SUMMARY_REFRESH_MS,
    }),
  gameTopics: (params: GameTopicListParams) =>
    queryOptions({
      queryKey: adminKeys.gameTopics(params),
      queryFn: () => getAdminApi().gameTopics(params),
      placeholderData: (previous) => previous,
    }),
  gameTopic: (id: string) =>
    queryOptions({ queryKey: adminKeys.gameTopic(id), queryFn: () => getAdminApi().gameTopic(id) }),
  topicQuestions: (topicId: string) =>
    queryOptions({
      queryKey: adminKeys.topicQuestions(topicId),
      queryFn: () => getAdminApi().topicQuestions(topicId),
    }),
  usersDashboard: (days: UsersDashboardPeriod) =>
    queryOptions({
      queryKey: adminKeys.usersDashboard(days),
      queryFn: () => getAdminApi().usersDashboard(days),
      placeholderData: (previous) => previous,
    }),
  users: (params: UserListParams) =>
    queryOptions({
      queryKey: adminKeys.users(params),
      queryFn: () => getAdminApi().users(params),
      placeholderData: (previous) => previous,
    }),
};
