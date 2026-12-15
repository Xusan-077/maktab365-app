import { ROUTES } from "@/lib/utils/routes";

/** Admin sahifalari (til prefiksisiz). Kitoblar — PDF darsliklar. */
export const ADMIN_ROUTES = {
  home: ROUTES.admin,
  pdfBooks: `${ROUTES.admin}/books`,
  newPdfBook: `${ROUTES.admin}/books/new`,
  bulkPdfBooks: `${ROUTES.admin}/books/bulk`,
  subjects: `${ROUTES.admin}/subjects`,
  schools: `${ROUTES.admin}/schools`,
  /** «Kitoblar → Analitika» tabi. */
  stats: `${ROUTES.admin}/books?bolim=analitika`,
  users: `${ROUTES.admin}/users`,
  messages: `${ROUTES.admin}/messages`,
  games: `${ROUTES.admin}/games`,
  /** «So'z o'yini» so'zlar bazasi. */
  vocabulary: `${ROUTES.admin}/word-bank`,
  presentations: `${ROUTES.admin}/presentations`,
  /** «Taqdimotlar → Shablonlar» tabi: PPTX shablonlar, qo'llanma, AI prompt. */
  templates: `${ROUTES.admin}/presentations?bolim=shablonlar`,
  /** Slayd elementlari maketi muharriri (joylashuv va matn uslubi); `?shablon=<id>`. */
  templateLayout: `${ROUTES.admin}/template-layout`,
} as const;

export const adminPdfBookPath = (id: string) => `${ADMIN_ROUTES.pdfBooks}/${id}`;
/** Qoralamani o'quvchi ko'rinishida oldindan ko'rish (admin qobig'ida). */
export const adminPdfBookPreviewPath = (id: string) => `${adminPdfBookPath(id)}/preview`;
/** Mavzu (mundarija bo'limi) materiallari: Xulosa, Taqdimot… */
export const adminTopicPath = (bookId: string, topicId: string) =>
  `${adminPdfBookPath(bookId)}/topic/${topicId}`;

/** O'yin mavzusi: `/admin/games/<id>`; `returnTo` — "Orqaga" manzili (`?qaytish=`). */
export const adminGameTopicPath = (id: string, returnTo?: string) =>
  `${ADMIN_ROUTES.games}/${id}${returnTo ? `?qaytish=${encodeURIComponent(returnTo)}` : ""}`;

/** Interaktiv prezentatsiya muharriri: `/admin/presentations/<id>`. */
export const adminPresentationPath = (id: string) => `${ADMIN_ROUTES.presentations}/${id}`;
