import { ROUTES } from "@/lib/utils/routes";

/**
 * Admin paneli alohida subdomenda (`ADMIN_URL`, masalan `https://admin.darslik365.uz`).
 * `ADMIN_URL` bo'sh bo'lsa (lokal, preview) hech narsa o'zgarmaydi — admin shu domenda ishlaydi.
 *
 * - admin domenida: `/` → `/<til>/admin`; admin hududidan tashqari yo'l → asosiy saytga;
 * - asosiy saytda: admin hududi (`/admin`, `/login`, parolni tiklash) → admin domeniga.
 * Sessiya cookie'si domenga bog'liq: admin faqat admin domenida kiradi.
 */
const ADMIN_AREA = [
  ROUTES.admin,
  ROUTES.login,
  ROUTES.forgotPassword,
  ROUTES.resetPassword,
  ROUTES.verifyEmail,
] as const;

const isUnder = (path: string, route: string) => path === route || path.startsWith(`${route}/`);

export const isAdminArea = (path: string) => ADMIN_AREA.some((route) => isUnder(path, route));

/** `https://admin.darslik365.uz/` → `admin.darslik365.uz`; yaroqsiz yoki bo'sh — `null`. */
export function parseOrigin(value: string | undefined | null): URL | null {
  const text = value?.trim();
  if (!text) return null;
  try {
    const url = new URL(text);
    return url.protocol === "https:" || url.protocol === "http:" ? url : null;
  } catch {
    return null;
  }
}

export interface AdminHostInput {
  /** So'rov hosti (`admin.darslik365.uz`, port bilan bo'lishi mumkin). */
  host: string | null;
  /** Til prefiksi bilan yo'l (`/uz/admin`). */
  pathname: string;
  /** Til prefiksisiz yo'l (`/admin`). */
  bare: string;
  search: string;
  locale: string;
  adminUrl: string | undefined;
  siteUrl: string | undefined;
}

/** Boshqa domenga yo'naltirish kerak bo'lsa — to'liq URL, aks holda `null`. */
export function adminHostRedirect({
  host,
  pathname,
  bare,
  search,
  locale,
  adminUrl,
  siteUrl,
}: AdminHostInput): string | null {
  const admin = parseOrigin(adminUrl);
  if (!admin || !host) return null;
  // Mini App kirishi har ikki domenda: sessiya cookie'si domenga bog'liq, shuning uchun admin
  // `/tg` ni o'z domenida ochadi.
  if (bare === ROUTES.miniApp) return null;
  const onAdminHost = host.toLowerCase() === admin.host.toLowerCase();
  if (onAdminHost) {
    if (bare === "/") return `${admin.origin}/${locale}${ROUTES.admin}`;
    if (isAdminArea(bare)) return null;
    const site = parseOrigin(siteUrl);
    return site && site.host !== admin.host ? `${site.origin}${pathname}${search}` : null;
  }
  return isAdminArea(bare) ? `${admin.origin}${pathname}${search}` : null;
}
