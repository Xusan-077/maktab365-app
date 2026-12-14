export const ROUTES = {
  home: "/",
  textbooks: "/textbooks",
  about: "/about",
  /** Admin kirish sahifasi (email + parol). O'quvchi/teacher — `AuthModal` (Google, Telegram). */
  login: "/login",
  forgotPassword: "/forgot-password",
  resetPassword: "/reset-password",
  verifyEmail: "/verify-email",
  onboarding: "/onboarding",
  cabinet: "/student",
  /** O'quvchi paneli ichidagi darsliklar katalogi; kitob tanlansa mundarija xaritasi. */
  cabinetTextbooks: "/student/textbooks",
  cabinetHelp: "/student/help",
  /** «Mening xatolarim» va xatolar ustida ishlash. */
  cabinetMistakes: "/student/mistakes",
  cabinetRating: "/student/rating",
  /** Daraja tizimi: unvon, darajalar yo'li, nishonlar, XP qoidalari (`?bolim=`). */
  cabinetLevel: "/student/level",
  teacherRating: "/teacher/rating",
  cabinetMistakesPractice: "/student/mistakes/practice",
  /** O'quvchi paneli: saytdagi taqdimotlar — faqat o'z sinfi. */
  cabinetPresentations: "/student/presentations",
  teacher: "/teacher",
  teacherHelp: "/teacher/help",
  /** Panel ichidagi darsliklar katalogi (asosiy sayt katalogiga chiqarmaydi). */
  teacherTextbooks: "/teacher/textbooks",
  /** Ustozning shaxsiy taqdimotlari (PDF yuklash, ko'rish). */
  teacherPresentations: "/teacher/presentations",
  teacherPresentationCatalog: "/teacher/presentations/catalog",
  teacherGameCatalog: "/teacher/games",
  /** Ustozning shaxsiy interaktiv o'yinlari (admin o'yinlaridan alohida). */
  teacherGames: "/teacher/my-games",
  teacherGameNew: "/teacher/my-games/new",
  settings: "/settings",
  admin: "/admin",
  search: "/search",
  help: "/help",
  /** Alohida aloqa sahifasi yo'q: Yordam sahifasidagi murojaat formasi (`/aloqa` → 308 `/help`). */
  contact: "/help#contact",
  terms: "/terms",
  privacy: "/privacy",
  offline: "/offline",
  games: "/games",
  wordGame: "/games/word-game",
  /** Ochiq taqdimotlar katalogi (darsliklar mavzulari bo'yicha). */
  presentations: "/presentations",
  /** Taqdimot sahifasi bazasi (`/presentation/<id>`); katalog — `presentations`, `/presentation` unga 308. */
  decks: "/presentation",
  /** Kutubxona (maktab darsliklaridan boshqa barcha kitoblar). */
  books: "/library",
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

const TEXTBOOKS: Record<AppBase, string> = {
  marketing: ROUTES.textbooks,
  kabinet: ROUTES.cabinetTextbooks,
  ustoz: ROUTES.teacherTextbooks,
};

/** Darsliklar katalogi bazasi: har panelning o'z katalogi bor (asosiy saytga chiqarmaydi). */
export const textbooksOf = (base: AppBase) => TEXTBOOKS[base];

/** Darsliklar katalogi (sinf → fan → kitoblar): hamma uchun ochiq, panel ichida ham shu sahifa. */
export const catalogPath = (base: AppBase = "marketing") => textbooksOf(base);
/** Sinf bo'yicha katalog: `/textbooks?sinf=9` (alohida sinf sahifasi yo'q). */
export const gradePath = (grade: number, base: AppBase = "marketing") =>
  `${textbooksOf(base)}?sinf=${grade}`;

/** Kitobning yo'l qismlari (API `PdfBook` ning ichki to'plami). */
export interface BookRef {
  grade: number;
  slug: string;
}

/** Kitob sahifasi: `/textbooks/9/9-sinf-algebra`. */
export const pdfBookPath = (book: BookRef, base: AppBase = "marketing") =>
  `${textbooksOf(base)}/${book.grade}/${book.slug}`;

/** O'qish oynasi: `/textbooks/9/9-sinf-algebra/read?page=N`. */
export const readerPath = (book: BookRef, page?: number) =>
  `${pdfBookPath(book)}/read${page && page > 1 ? `?page=${page}` : ""}`;

/** Aynan shu bet (1-bet ham `?page=1` bilan — saqlangan pozitsiyaga o'tib ketmasin). */
export const readerPagePath = (book: BookRef, page: number) =>
  `${pdfBookPath(book)}/read?page=${Math.max(1, page)}`;

/** Taqdimot sahifasi: `/presentation/<id>[?slayd=N]`. */
export const deckPath = (id: string, slide?: number) =>
  `${ROUTES.decks}/${id}${slide && slide > 1 ? `?slayd=${slide}` : ""}`;

/** Mavzu taqdimoti: `/textbooks/9/9-sinf-algebra/presentation/<mavzu id>[?slayd=N]`. */
export const presentationPath = (book: BookRef, topicId: string, slide?: number) =>
  `${pdfBookPath(book)}/presentation/${topicId}${slide && slide > 1 ? `?slayd=${slide}` : ""}`;

/** Mavzu testi (faqat o'quvchi paneli): `/student/textbooks/9/9-sinf-algebra/test/<mavzu id>`. */
export const topicTestPath = (book: BookRef, chapterId: string) =>
  `${pdfBookPath(book, "kabinet")}/test/${chapterId}`;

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

export const WORD_GAME_PLAY_PATH = `${ROUTES.games}/word-game/play`;

/** «So'z o'yini» to'plamlari: `/games/word-game/en/a1`. */
export const wordSetsPath = (language: string, level: string) =>
  `${ROUTES.wordGame}/${language}/${level.toLowerCase()}`;

/** O'yin mavzusi sahifasi (indekslanadi): `/games/<mavzu slug>`. */
export const gameTopicPath = (topicSlug: string) => `${ROUTES.games}/${topicSlug}`;

/** O'yin ekrani: `/games/kvadrat-tenglamalar-3f2a9c1d0b4e/sirli-quti`. */
export const gamePlayPath = (topicSlug: string, game: string) =>
  `${ROUTES.games}/${topicSlug}/${game}`;

/** O'yin natijasi: `/games/<mavzu>/result`. */
export const gameResultPath = (topicSlug: string) => `${ROUTES.games}/${topicSlug}/result`;

/** Ustozning shaxsiy testlari: `/teacher/testlar/<id>/play` va h.k. */
/** Ustoz taqdimotlari: ro'yxat va ko'rish (`/teacher/presentations[/<id>]`). */
export const teacherDeckPaths = {
  list: () => ROUTES.teacherPresentations,
  view: (id: string) => `${ROUTES.teacherPresentations}/${id}`,
};

/** Ustoz o'yinlari: ro'yxat, yaratish, tahrirlash va o'ynash (`/teacher/my-games/…`). */
export const teacherGamePaths = {
  list: () => ROUTES.teacherGames,
  create: () => ROUTES.teacherGameNew,
  edit: (id: string) => `${ROUTES.teacherGames}/${id}/edit`,
  play: (id: string) => `${ROUTES.teacherGames}/${id}/play`,
};

/** Kutubxona kitobi: `/library/<slug>`. */
export const libraryBookPath = (slug: string) => `${ROUTES.books}/${slug}`;

/** Kutubxona o'qish oynasi: `/library/<slug>/read[?bet=N]`. */
export const libraryReaderPath = (slug: string, page?: number) =>
  `${libraryBookPath(slug)}/read${page && page > 1 ? `?bet=${page}` : ""}`;

/** Id bilan havola (kitob slug'i qo'lda bo'lmagan joylar: yozuvlar, o'qish paneli); sahifa slug'ga yo'naltiradi. */
export const bookPath = (idOrSlug: string) => `${ROUTES.books}/${idOrSlug}`;
export const bookReaderPath = (idOrSlug: string, page?: number) =>
  libraryReaderPath(idOrSlug, page);

/** So'z o'yinidan qaytish: `/games` dagi oyna; to'plam o'yinida — to'plamlar qadami. */
export const wordReturnPath = (settings: {
  language: string;
  levels: readonly string[];
  mode: string;
  sets?: readonly number[];
}) =>
  `${ROUTES.games}?til=${settings.language}` +
  (settings.sets ? `&daraja=${settings.levels[0].toLowerCase()}&tur=${settings.mode}` : "");
