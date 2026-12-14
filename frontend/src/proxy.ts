import { NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";
import { auth } from "@/auth";
import { adminHostRedirect } from "@/lib/auth/admin-host";
import { resolveAuthRedirect } from "@/lib/auth/redirects";
import { isAdminDenied } from "@/lib/auth/staff";
import { resolveBaseUrl } from "@/lib/api/http-client";
import { defaultLocale, isLocale, locales } from "@/lib/i18n/config";
import { routing } from "@/lib/i18n/routing";
import {
  bookPageRef,
  legacyBookId,
  legacyBookTarget,
  legacyGradeRedirect,
} from "@/lib/pdf/legacy-redirect";
import { libraryPageRef, parseBookRef } from "@/lib/books/ref";
import { GRADES } from "@/types/catalog";
import { englishPath } from "@/lib/utils/legacy-paths";
import { libraryBookPath, pdfBookPath } from "@/lib/utils/routes";

const intlMiddleware = createMiddleware(routing);

const LOCALE_PREFIX = new RegExp(`^/(?:${locales.join("|")})(?=/|$)`);

/** Eski `/textbooks/<uuid>` uchun yangi o'qish manzili (kitob topilmasa yoki backend javob bermasa `null`). */
async function legacyBookRedirect(id: string, search: string): Promise<string | null> {
  try {
    const response = await fetch(`${resolveBaseUrl()}/api/v1/pdf-books/${id}/`, {
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) return null;
    const book = (await response.json()) as { grade: number; slug: string };
    return legacyBookTarget(book, search);
  } catch {
    return null;
  }
}

/**
 * Kitob sahifasi (`/textbooks/<sinf>/<slug>`) uchun haqiqiy HTTP holati. Sahifa o'zi buni qila
 * olmaydi: slug oldindan noma'lum, kontent streaming bilan keladi va status allaqachon 200 bo'ladi
 * (soft 404). Shuning uchun shu yerda: yo'q kitob — 404 (rewrite), boshqa sinfdagi — 308.
 * Backend javob bermasa (tarmoq, 5xx) so'rov sahifaga o'tadi.
 */
async function bookPageCheck(
  ref: { grade: number; slug: string },
  locale: string,
  origin: string,
): Promise<NextResponse | null> {
  const notFoundResponse = () => NextResponse.rewrite(new URL(`/${locale}/not-found-book`, origin));
  if (!(GRADES as readonly number[]).includes(ref.grade)) return notFoundResponse();
  try {
    const response = await fetch(
      `${resolveBaseUrl()}/api/v1/pdf-books/by-slug/${encodeURIComponent(ref.slug)}/`,
      { signal: AbortSignal.timeout(3000) },
    );
    if (response.status === 404) return notFoundResponse();
    if (!response.ok) return null;
    const book = (await response.json()) as { grade: number; slug: string };
    if (book.grade !== ref.grade) {
      return NextResponse.redirect(new URL(`/${locale}${pdfBookPath(book)}`, origin), 308);
    }
  } catch {
    // Backend javob bermadi: tekshiruvsiz davom etamiz (sahifa o'zi notFound() qiladi).
  }
  return null;
}

/**
 * Kutubxona kitobi sahifasi (`/library/<ref>`) uchun haqiqiy HTTP holati (sahifa streaming bilan
 * keladi — o'zi status bera olmaydi): yo'q kitob — 404, eski UUID havola — slug manziliga 308.
 * Backend javob bermasa (tarmoq, 5xx) so'rov sahifaga o'tadi.
 */
async function libraryPageCheck(
  ref: string,
  locale: string,
  origin: string,
): Promise<NextResponse | null> {
  const notFoundResponse = () =>
    NextResponse.rewrite(new URL(`/${locale}/not-found-library`, origin));
  const parsed = parseBookRef(ref);
  if (!parsed) return notFoundResponse();
  const endpoint =
    parsed.kind === "id"
      ? `/api/v1/books/${parsed.value}/`
      : `/api/v1/books/by-slug/${encodeURIComponent(parsed.value)}/`;
  try {
    const response = await fetch(`${resolveBaseUrl()}${endpoint}`, {
      signal: AbortSignal.timeout(3000),
    });
    if (response.status === 404) return notFoundResponse();
    if (!response.ok || parsed.kind === "slug") return null;
    const book = (await response.json()) as { slug: string };
    return NextResponse.redirect(new URL(`/${locale}${libraryBookPath(book.slug)}`, origin), 308);
  } catch {
    // Backend javob bermadi: tekshiruvsiz davom etamiz (sahifa o'zi notFound() qiladi).
  }
  return null;
}

/** O'yin mavzusi sahifasi (`/games/<slug>`); o'yin ekrani va natija (`/games/<slug>/<...>`) emas. */
const GAME_TOPIC_PATH = /^\/games\/([^/]+)\/?$/;

/**
 * O'yin mavzusi sahifasi uchun haqiqiy 404 (sahifa streaming bilan keladi — o'zi status bera olmaydi).
 * Backend javob bermasa (tarmoq, 5xx) so'rov sahifaga o'tadi.
 */
async function gameTopicCheck(
  slug: string,
  locale: string,
  origin: string,
): Promise<NextResponse | null> {
  try {
    const response = await fetch(
      `${resolveBaseUrl()}/api/v1/games/topics/${encodeURIComponent(slug)}/`,
      { signal: AbortSignal.timeout(3000) },
    );
    if (response.status === 404) {
      return NextResponse.rewrite(new URL(`/${locale}/not-found-game`, origin));
    }
  } catch {
    // Backend javob bermadi: tekshiruvsiz davom etamiz (sahifa o'zi notFound() qiladi).
  }
  return null;
}

/**
 * Sessiyaga qarab yo'naltirish (`resolveAuthRedirect`), qolgani — faqat til yo'naltirishi.
 * `auth()` o'rami access muddati yaqinlashganda backend tokenlarini yangilaydi va cookie'ni yozadi.
 * Haqiqiy tekshiruv `AccountGate` da.
 */
export default auth(async (request) => {
  const { pathname, search, origin } = request.nextUrl;
  const first = pathname.split("/")[1];
  const locale = isLocale(first) ? first : defaultLocale;
  const bare = pathname.replace(LOCALE_PREFIX, "") || "/";
  // Eski o'zbekcha manzillar: 308, query (email tokenlari ham) o'zgarmaydi. Tilsiz havolaga tilni
  // keyingi qadamda next-intl tanlaydi.
  const english = englishPath(bare);
  if (english) {
    const prefix = isLocale(first) ? `/${first}` : "";
    return NextResponse.redirect(new URL(`${prefix}${english}${search}`, origin), 308);
  }
  // Admin paneli `ADMIN_URL` subdomenida: admin hududi u yerga, qolgani asosiy saytga (307).
  const hostTarget = adminHostRedirect({
    host: request.headers.get("x-forwarded-host") ?? request.headers.get("host"),
    pathname,
    bare,
    search,
    locale,
    adminUrl: process.env.ADMIN_URL,
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
  });
  if (hostTarget) return NextResponse.redirect(hostTarget);
  // Eski katalog va kitob havolalari yangi manzillarga doimiy (308) yo'naltiriladi.
  const gradeTarget = legacyGradeRedirect(bare, search);
  if (gradeTarget) return NextResponse.redirect(new URL(`/${locale}${gradeTarget}`, origin), 308);
  const legacyId = legacyBookId(bare);
  if (legacyId) {
    const target = await legacyBookRedirect(legacyId, search);
    if (target) return NextResponse.redirect(new URL(`/${locale}${target}`, origin), 308);
  }
  const bookRef = bookPageRef(bare);
  if (bookRef) {
    const checked = await bookPageCheck(bookRef, locale, origin);
    if (checked) return checked;
  }
  const libraryRef = libraryPageRef(bare);
  if (libraryRef) {
    const checked = await libraryPageCheck(libraryRef, locale, origin);
    if (checked) return checked;
  }
  const gameTopic = GAME_TOPIC_PATH.exec(bare);
  // «So'z o'yini» mavzu emas, o'z sahifasi bor.
  if (gameTopic && gameTopic[1] !== "word-game") {
    const checked = await gameTopicCheck(gameTopic[1], locale, origin);
    if (checked) return checked;
  }
  const target = resolveAuthRedirect({
    path: pathname.replace(LOCALE_PREFIX, "") || "/",
    returnTo: `${pathname}${search}`,
    session: request.auth,
  });
  if (target) return NextResponse.redirect(new URL(`/${locale}${target}`, origin));
  // Staff bo'lmaganlar uchun /admin mavjud emasdek: noma'lum yo'lga rewrite → 404 holati.
  const path = pathname.replace(LOCALE_PREFIX, "") || "/";
  if (isAdminDenied(path, request.auth?.user?.staff)) {
    return NextResponse.rewrite(new URL(`/${locale}/not-found-admin`, origin));
  }
  return intlMiddleware(request);
});

export const config = {
  // API, Next.js ichki yo'llari va fayllar (nuqtali yo'llar) tilga bog'lanmaydi
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
