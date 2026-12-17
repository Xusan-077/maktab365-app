/**
 * Telegram Mini App yordamchilari. Hammasi faqat Mini App ichida yoqiladi: oddiy saytda skript
 * yuklanmaydi va hech narsa o'zgarmaydi.
 */
export const TELEGRAM_SCRIPT_SRC = "https://telegram.org/js/telegram-web-app.js";

const FLAG_KEY = "darslik365:mini-app";

/** `#tgWebAppData=…&tgWebAppPlatform=…` — Telegram har ishga tushirishda hash'ga yozadi. */
export const hasLaunchParams = (hash: string) => /(^|[#&])tgWebApp(Data|Platform)=/.test(hash);

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/**
 * Mini App ichidamizmi: hash'da ishga tushirish parametrlari bor yoki shu sessiyada bor edi
 * (Next navigatsiyasi hash'ni tashlab yuboradi, sessionStorage qoladi).
 */
export function detectMiniApp(hash: string, storage: StorageLike): boolean {
  if (hasLaunchParams(hash)) {
    markMiniApp(storage);
    return true;
  }
  // Telegram skripti o'z `__telegram__initParams` ini oddiy brauzerda ham yozadi — unga tayanilmaydi.
  return storage.getItem(FLAG_KEY) === "1";
}

/** Haqiqiy Mini App ekani tasdiqlanganda (hash yoki bo'sh bo'lmagan `initData`) chaqiriladi. */
export function markMiniApp(storage: StorageLike) {
  storage.setItem(FLAG_KEY, "1");
}

export type MiniAppPanel = "site" | "admin" | "any";

/**
 * Qaysi domen: `ADMIN_URL` bo'sh — bitta domen (`any`); admin domenida — `admin` (faqat Telegrami
 * bog'langan xodim), qolganida — `site` (o'quvchi/ustoz; xodim admin domeniga yo'naltiriladi).
 */
export function miniAppPanel(host: string | null, adminUrl: string | undefined): MiniAppPanel {
  const admin = parseHost(adminUrl);
  if (!admin) return "any";
  return host?.toLowerCase() === admin ? "admin" : "site";
}

function parseHost(value: string | undefined): string | null {
  const text = value?.trim();
  if (!text) return null;
  try {
    return new URL(text).host.toLowerCase();
  } catch {
    return null;
  }
}

export interface LaunchParams {
  initData: string;
  platform: string;
  version: string;
  themeParams: unknown;
}

/**
 * Admin domeniga o'tish manzili. initData brauzer serveriga yetmasligi uchun hash'da yuboriladi
 * (Telegram skripti uni xuddi Telegram ochgandek o'qiydi).
 */
export function adminMiniAppUrl(adminUrl: string, locale: string, launch: LaunchParams): string {
  const hash = new URLSearchParams({
    tgWebAppData: launch.initData,
    tgWebAppPlatform: launch.platform,
    tgWebAppVersion: launch.version,
    tgWebAppThemeParams: JSON.stringify(launch.themeParams ?? {}),
  });
  return `${new URL(adminUrl).origin}/${locale}/tg#${hash}`;
}

/** Ulash kodi: katta-kichik harf va tire/bo'sh joyga qaramaydi (backend ham shunday normallashtiradi). */
export const normalizeLinkCode = (value: string) => value.replace(/[^a-z0-9]/gi, "").toUpperCase();

export const isLinkCode = (value: string) => normalizeLinkCode(value).length === 8;

/** Panel bosh sahifalarida Telegram «Orqaga» tugmasi yashirin (u yerdan chiqish — yopish tugmasi). */
const NO_BACK = ["/", "/tg", "/student", "/teacher", "/admin", "/onboarding"];

/** `pathname` til prefiksi bilan (`/uz/student/textbooks`). */
export function showBackButton(pathname: string): boolean {
  const bare = pathname.replace(/^\/(uz-Cyrl|uz|ru|en)(?=\/|$)/, "") || "/";
  return !NO_BACK.includes(bare.replace(/\/$/, "") || "/");
}
