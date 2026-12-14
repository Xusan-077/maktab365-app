import { ROUTES } from "@/lib/utils/routes";

/** Admin sahifalari (til prefiksisiz). Kitoblar — PDF darsliklar. */
export const ADMIN_ROUTES = {
  home: ROUTES.admin,
  pdfBooks: `${ROUTES.admin}/kitoblar`,
  newPdfBook: `${ROUTES.admin}/kitoblar/yangi`,
  bulkPdfBooks: `${ROUTES.admin}/kitoblar/ommaviy`,
  /** Kutubxona kitoblari yo'llari prefiksi (`/yangi`, `/turlar`, `/<id>`); ro'yxat — `libraryList`. */
  library: `${ROUTES.admin}/kutubxona`,
  /** «Kitoblar → Kutubxona» tabi. */
  libraryList: `${ROUTES.admin}/kitoblar?bolim=kutubxona`,
  newLibraryBook: `${ROUTES.admin}/kutubxona/yangi`,
  libraryTypes: `${ROUTES.admin}/kutubxona/turlar`,
  subjects: `${ROUTES.admin}/fanlar`,
  schools: `${ROUTES.admin}/maktablar`,
  /** «Kitoblar → Analitika» tabi. */
  stats: `${ROUTES.admin}/kitoblar?bolim=analitika`,
  users: `${ROUTES.admin}/foydalanuvchilar`,
  messages: `${ROUTES.admin}/xabarlar`,
  games: `${ROUTES.admin}/oyinlar`,
  /** «So'z o'yini» so'zlar bazasi. */
  vocabulary: `${ROUTES.admin}/soz-bazasi`,
  presentations: `${ROUTES.admin}/taqdimotlar`,
  /** «Taqdimotlar → Shablonlar» tabi: PPTX shablonlar, qo'llanma, AI prompt. */
  templates: `${ROUTES.admin}/taqdimotlar?bolim=shablonlar`,
  /** Slayd elementlari maketi muharriri (joylashuv va matn uslubi); `?shablon=<id>`. */
  templateLayout: `${ROUTES.admin}/shablon-maketi`,
} as const;

export const adminPdfBookPath = (id: string) => `${ADMIN_ROUTES.pdfBooks}/${id}`;
/** Qoralamani o'quvchi ko'rinishida oldindan ko'rish (admin qobig'ida). */
export const adminPdfBookPreviewPath = (id: string) => `${adminPdfBookPath(id)}/korish`;
/** Mavzu (mundarija bo'limi) materiallari: Xulosa, Taqdimot… */
export const adminTopicPath = (bookId: string, topicId: string) =>
  `${adminPdfBookPath(bookId)}/mavzu/${topicId}`;

/** Kutubxona (kitoblar bo'limi) kitobi: `/admin/kutubxona/<id>`. */
export const adminLibraryBookPath = (id: string) => `${ADMIN_ROUTES.library}/${id}`;

/** O'yin mavzusi: `/admin/oyinlar/<id>`; `returnTo` — "Orqaga" manzili (`?qaytish=`). */
export const adminGameTopicPath = (id: string, returnTo?: string) =>
  `${ADMIN_ROUTES.games}/${id}${returnTo ? `?qaytish=${encodeURIComponent(returnTo)}` : ""}`;

/** Interaktiv prezentatsiya muharriri: `/admin/taqdimotlar/<id>`. */
export const adminPresentationPath = (id: string) => `${ADMIN_ROUTES.presentations}/${id}`;
