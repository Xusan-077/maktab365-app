import { ROUTES } from "@/lib/utils/routes";

/** Admin sahifalari (til prefiksisiz). Kitoblar — PDF darsliklar. */
export const ADMIN_ROUTES = {
  home: ROUTES.admin,
  pdfBooks: `${ROUTES.admin}/kitoblar`,
  newPdfBook: `${ROUTES.admin}/kitoblar/yangi`,
  bulkPdfBooks: `${ROUTES.admin}/kitoblar/ommaviy`,
  library: `${ROUTES.admin}/kutubxona`,
  newLibraryBook: `${ROUTES.admin}/kutubxona/yangi`,
  libraryTypes: `${ROUTES.admin}/kutubxona/turlar`,
  subjects: `${ROUTES.admin}/fanlar`,
  stats: `${ROUTES.admin}/statistika`,
  users: `${ROUTES.admin}/foydalanuvchilar`,
  messages: `${ROUTES.admin}/xabarlar`,
  games: `${ROUTES.admin}/oyinlar`,
  presentations: `${ROUTES.admin}/taqdimotlar`,
  /** Shablonli (JSON) va PDF taqdimotlar: qo'shish + saqlanganlar ro'yxati. */
  deckAdd: `${ROUTES.admin}/taqdimot`,
  /** Shablonlar: kartalar, qo'llanma, AI prompt. */
  templates: `${ROUTES.admin}/shablonlar`,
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
