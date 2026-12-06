export const ROUTES = {
  home: "/",
  textbooks: "/darsliklar",
  about: "/loyiha-haqida",
  /** Admin kirish sahifasi (email + parol). O'quvchi/ustoz — `AuthModal` (Google, Telegram). */
  login: "/kirish",
  forgotPassword: "/parolni-unutdim",
  resetPassword: "/parolni-tiklash",
  verifyEmail: "/email-tasdiqlash",
  onboarding: "/onboarding",
  cabinet: "/kabinet",
  cabinetSaved: "/kabinet/saqlanganlar",
  cabinetResults: "/kabinet/natijalar",
  cabinetSubjects: "/kabinet/fanlar",
  cabinetHelp: "/kabinet/yordam",
  teacher: "/ustoz",
  teacherSaved: "/ustoz/saqlanganlar",
  teacherHelp: "/ustoz/yordam",
  teacherQuizzes: "/ustoz/testlar",
  teacherQuizNew: "/ustoz/testlar/yangi",
  settings: "/sozlamalar",
  admin: "/admin",
  search: "/qidiruv",
  help: "/yordam",
  contact: "/aloqa",
  terms: "/shartlar",
  privacy: "/maxfiylik",
  offline: "/oflayn",
  games: "/games",
  /** Ochiq taqdimotlar katalogi (darsliklar mavzulari bo'yicha). */
  presentations: "/taqdimotlar",
  /** Shablonli (JSON/PDF) taqdimotlar katalogi; 0007 dan keyin `/taqdimotlar` ning o'zi bo'ladi. */
  decks: "/taqdimot",
  /** Kutubxona (maktab darsliklaridan boshqa barcha kitoblar). */
  books: "/kutubxona",
} as const;

/** Faqat shu yo'llar (va ichkilari) sessiya talab qiladi; qolgan hamma sahifa ochiq. */
export const PROTECTED_ROUTES = [
  ROUTES.cabinet,
  ROUTES.teacher,
  ROUTES.settings,
  ROUTES.admin,
] as const;

/** Havolalar qaysi bazaga ketadi: ochiq sayt yoki shaxsiy panel (o'quvchi kabineti / ustoz paneli). */
export type AppBase = "marketing" | "kabinet" | "ustoz";
export type PanelBase = Exclude<AppBase, "marketing">;

const BASE_PREFIX: Record<AppBase, string> = {
  marketing: "",
  kabinet: ROUTES.cabinet,
  ustoz: ROUTES.teacher,
};

/** Pathname (til prefiksisiz) qaysi panelga tegishli; panel emas bo'lsa `null`. */
export function appBaseOfPath(pathname: string): PanelBase | null {
  for (const base of ["kabinet", "ustoz"] as const) {
    const prefix = BASE_PREFIX[base];
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return base;
  }
  return null;
}

export const roleBase = (role: "student" | "teacher"): PanelBase =>
  role === "teacher" ? "ustoz" : "kabinet";

/** Bazaning bosh sahifasi: marketing → `/`, panel → kabinet yoki ustoz bosh sahifasi. */
export const baseHome = (base: AppBase) => (base === "marketing" ? ROUTES.home : BASE_PREFIX[base]);

/** Darsliklar katalogi (sinf → fan → kitoblar): hamma uchun ochiq, panel ichida ham shu sahifa. */
export const catalogPath = () => ROUTES.textbooks;
/** Sinf bo'yicha katalog: `/darsliklar?sinf=9` (alohida sinf sahifasi yo'q). */
export const gradePath = (grade: number) => `${ROUTES.textbooks}?sinf=${grade}`;

/** Kitobning yo'l qismlari (API `PdfBook` ning ichki to'plami). */
export interface BookRef {
  grade: number;
  slug: string;
}

/** Kitob sahifasi: `/darsliklar/9/9-sinf-algebra`. */
export const pdfBookPath = (book: BookRef) => `${ROUTES.textbooks}/${book.grade}/${book.slug}`;

/** O'qish oynasi: `/darsliklar/9/9-sinf-algebra/oqish?page=N`. */
export const readerPath = (book: BookRef, page?: number) =>
  `${pdfBookPath(book)}/oqish${page && page > 1 ? `?page=${page}` : ""}`;

/** Aynan shu bet (1-bet ham `?page=1` bilan — saqlangan pozitsiyaga o'tib ketmasin). */
export const readerPagePath = (book: BookRef, page: number) =>
  `${pdfBookPath(book)}/oqish?page=${Math.max(1, page)}`;

/** Taqdimot sahifasi: `/taqdimot/<id>[?slayd=N]`. */
export const deckPath = (id: string, slide?: number) =>
  `${ROUTES.decks}/${id}${slide && slide > 1 ? `?slayd=${slide}` : ""}`;

/** Mavzu taqdimoti: `/darsliklar/9/9-sinf-algebra/taqdimot/<mavzu id>[?slayd=N]`. */
export const presentationPath = (book: BookRef, topicId: string, slide?: number) =>
  `${pdfBookPath(book)}/taqdimot/${topicId}${slide && slide > 1 ? `?slayd=${slide}` : ""}`;

/** Panel ichidagi Yordam sahifasi (rolga mos). */
export const helpPath = (base: PanelBase) =>
  base === "kabinet" ? ROUTES.cabinetHelp : ROUTES.teacherHelp;

/** Kirgandan keyin rolga mos bosh sahifa: o'quvchi → kabinet, o'qituvchi → ustoz. */
export const dashboardPath = (role: "student" | "teacher") =>
  role === "teacher" ? ROUTES.teacher : ROUTES.cabinet;

/** `callbackUrl` faqat shu saytning ichki yo'li bo'lsin (open redirect'dan himoya). */
export function safeCallbackPath(value: string | null | undefined): string | undefined {
  return value && value.startsWith("/") && !value.startsWith("//") && !value.includes("\\")
    ? value
    : undefined;
}

/** Mavzu slug'i bo'limning UUID'sidan: backend nomsiz `3f2a9c1d0b4e` (12 hex) ni ham qabul qiladi. */
export const gameTopicSlug = (chapterId: string) => chapterId.replaceAll("-", "").slice(0, 12);

/** O'yin mavzusi sahifasi (indekslanadi): `/games/<mavzu slug>`. */
export const gameTopicPath = (topicSlug: string) => `${ROUTES.games}/${topicSlug}`;

/** O'yin ekrani: `/games/kvadrat-tenglamalar-3f2a9c1d0b4e/sirli-quti`. */
export const gamePlayPath = (topicSlug: string, game: string) =>
  `${ROUTES.games}/${topicSlug}/${game}`;

/** O'yin natijasi: `/games/<mavzu>/natija`. */
export const gameResultPath = (topicSlug: string) => `${ROUTES.games}/${topicSlug}/natija`;

/** Ustozning shaxsiy testlari: `/ustoz/testlar/<id>/oynash` va h.k. */
export const quizPaths = {
  list: () => ROUTES.teacherQuizzes,
  create: () => ROUTES.teacherQuizNew,
  edit: (id: string) => `${ROUTES.teacherQuizzes}/${id}/tahrirlash`,
  play: (id: string) => `${ROUTES.teacherQuizzes}/${id}/oynash`,
  results: (id: string) => `${ROUTES.teacherQuizzes}/${id}/natijalar`,
  /** Havola orqali ochiladigan ommaviy test (login shart emas). */
  publicQuiz: (id: string) => `/test/${id}`,
};
/** Kutubxona kitobi: `/kutubxona/<slug>`. */
export const libraryBookPath = (slug: string) => `${ROUTES.books}/${slug}`;

/** Kutubxona o'qish oynasi: `/kutubxona/<slug>/oqish[?bet=N]`. */
export const libraryReaderPath = (slug: string, page?: number) =>
  `${libraryBookPath(slug)}/oqish${page && page > 1 ? `?bet=${page}` : ""}`;

/** Id bilan havola (kitob slug'i qo'lda bo'lmagan joylar: yozuvlar, o'qish paneli); sahifa slug'ga yo'naltiradi. */
export const bookPath = (idOrSlug: string) => `${ROUTES.books}/${idOrSlug}`;
export const bookReaderPath = (idOrSlug: string, page?: number) =>
  libraryReaderPath(idOrSlug, page);

/** Yangi formatdagi taqdimot demosi (faqat lokal test): `/presentation-demo/<slug>`. */
export const presentationDemoPath = (slug: string) => `/presentation-demo/${slug}`;
