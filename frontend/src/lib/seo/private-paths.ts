/**
 * Qidiruv indeksiga kirmaydigan yo'llar (tilsiz, `/*` — har qanday til prefiksi bilan).
 * `robots.ts` shu ro'yxatdan disallow yozadi; har bir sahifa baribir o'zi `noindex,nofollow` beradi
 * (robots.txt faqat yurishni to'xtatadi, indeksdan chiqarishni meta teg kafolatlaydi).
 */
export const PRIVATE_PATHS = [
  "/admin",
  "/student",
  "/teacher",
  "/settings",
  "/login",
  "/onboarding",
  "/verify-email",
  "/reset-password",
  "/forgot-password",
  "/offline",
] as const;

/** O'qish oynalari: `/textbooks/N/<slug>/read`, `/library/<slug>/read`, taqdimot, o'yin natijasi. */
export const PRIVATE_PATTERNS = ["/*/read", "/*/presentation/", "/*/result"] as const;

export const ROBOTS_DISALLOW = [
  "/api/",
  ...PRIVATE_PATHS.map((path) => `/*${path}`),
  ...PRIVATE_PATTERNS,
];
