import type { AbstractIntlMessages } from "next-intl";

/**
 * Brauzerga yuboriladigan tarjimalar. Provider'ga berilgan xabarlar har bir sahifa HTML'iga (va
 * prefetch javobiga) yoziladi, shuning uchun har bo'lim faqat o'zinikini oladi; server komponentlar
 * bu ro'yxatga bog'liq emas. Yetishmagan nomni `client-messages.test.ts` aytadi.
 */
export const CLIENT_NAMESPACES = {
  /** Ildiz layout: kirish oynasi, toast, umumiy xato sahifalari. */
  root: ["a11y", "auth", "authForm", "authModal", "brand", "errors", "telegramLogin", "ui"],
  marketing: [
    "a11y",
    "auth",
    "brand",
    "catalogPage",
    "dev",
    "errors",
    "games",
    "home.teacher",
    "language",
    "nav",
    "offline",
    "panel",
    "pdfBooks.bookmark",
    "pdfBooks.card",
    "pdfBooks.contents",
    "pdfBooks.cover",
    "pdfBooks.page",
    "presentationsCatalog",
    "rank",
    "site",
    "support",
    "theme",
    "ui",
    "wordGame",
  ],
  app: [
    "a11y",
    "auth",
    "authForm",
    "brand",
    "cabinet",
    "catalogPage",
    "deck",
    "errors",
    "games",
    "language",
    "level",
    "library",
    "miniApp.linkCode",
    "mistakes",
    "nav",
    "offline",
    "onboarding",
    "panel",
    "pdfBooks.bookmark",
    "pdfBooks.card",
    "pdfBooks.contents",
    "pdfBooks.cover",
    "pdfBooks.page",
    "presentationsCatalog",
    "quiz",
    "rank",
    "rating",
    "settings",
    "site",
    "studentMap",
    "support",
    "teacher",
    "teacherGames",
    "teacherPresentations",
    "templateDecks",
    "textSize",
    "theme",
    "ui",
  ],
  auth: ["auth", "authForm", "brand", "miniApp", "onboarding", "ui"],
  login: ["a11y", "authForm", "brand", "language", "login", "telegramLogin", "ui"],
  play: ["brand", "deck", "games", "templateDecks", "wordGame"],
  reader: [
    "brand",
    "deck",
    "games",
    "htmlDeckViewer",
    "offline",
    "pdfBooks.annotations",
    "pdfBooks.appearance",
    "pdfBooks.bookmark",
    "pdfBooks.card",
    "pdfBooks.contents",
    "pdfBooks.controls",
    "pdfBooks.draw",
    "pdfBooks.find",
    "pdfBooks.nav",
    "pdfBooks.page",
    "pdfBooks.reader",
    "pdfBooks.selection",
    "pdfBooks.shortcuts",
    "pdfBooks.slides",
    "pdfBooks.toc",
    "support",
    "theme",
    "topic",
    "ui",
  ],
  "site-dev": [
    "auth",
    "brand",
    "errors",
    "language",
    "nav",
    "panel",
    "pdfBooks.card",
    "pdfBooks.cover",
    "site",
    "theme",
    "ui",
  ],
  admin: [
    "a11y",
    "admin",
    "auth",
    "authForm",
    "brand",
    "deck",
    "errors",
    "games",
    "language",
    "nav",
    "offline",
    "onboarding",
    "panel",
    "pdfBooks",
    "site.bookKind",
    "slideRenderer",
    "support",
    "templateDecks",
    "theme",
    "topic",
    "ui",
    "wordGame",
  ],
} as const satisfies Record<string, readonly string[]>;

export type ClientMessagesScope = keyof typeof CLIENT_NAMESPACES;

/** Bo'lim nomlari bo'yicha tanlaydi; `a.b` — faqat shu ichki qism. */
export function pickMessages(
  messages: AbstractIntlMessages,
  namespaces: readonly string[],
): AbstractIntlMessages {
  const picked: AbstractIntlMessages = {};
  for (const namespace of namespaces) {
    const path = namespace.split(".");
    const last = path.pop()!;
    let source = messages;
    let target = picked;
    for (const key of path) {
      source = source[key] as AbstractIntlMessages;
      target = (target[key] ??= {}) as AbstractIntlMessages;
    }
    target[last] = source[last];
  }
  return picked;
}
