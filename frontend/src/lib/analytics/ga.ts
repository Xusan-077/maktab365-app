import { isAdminArea } from "@/lib/auth/admin-host";
import { SITE_URL } from "@/lib/i18n/seo";
import { hasLaunchParams } from "@/lib/telegram/mini-app";
import { ROUTES } from "@/lib/utils/routes";

export type AnalyticsEvent =
  | "topic_open"
  | "book_open"
  | "test_start"
  | "test_finish"
  | "game_start"
  | "presentation_open"
  | "sign_up"
  | "login";

/** GA'ga ketadigan yagona ma'lumot. Shaxsiy maydon (ism, email, telefon, maktab, sinf harfi) qo'shilmaydi. */
export interface EventContext {
  grade?: number | null;
  /** Fan slug'i. */
  subject?: string | null;
  topicId?: string | null;
}

/** Build vaqtida kodga yoziladi; bo'sh bo'lsa analitika yo'q. */
export const GA_ID = process.env.NEXT_PUBLIC_GA_ID?.trim() ?? "";

declare global {
  interface Window {
    dataLayer?: unknown[];
    [key: `ga-disable-${string}`]: boolean;
  }
}

let configured = false;
/** Oxirgi `page_view` manzili: ichki o'tishda keyingi sahifaga referrer bo'ladi. */
let lastLocation: string | null = null;

/** Faqat production build va asosiy domen: lokal, preview va admin subdomenida o'chiq. */
const isAnalyticsHost = () =>
  GA_ID !== "" &&
  process.env.NODE_ENV === "production" &&
  window.location.hostname === new URL(SITE_URL).hostname;

/**
 * Admin hududi, tokenli sahifalar (parolni tiklash, email tasdiqlash) va Mini App kirishi (`/tg`,
 * hash'dagi `initData` — Telegram profili) kuzatilmaydi: GA sahifa manzilini o'zi yuboradi.
 */
export function isTrackedPage(pathname: string): boolean {
  const path = pathname.replace(/^\/[^/]+(?=\/)/, "");
  return (
    isAnalyticsHost() &&
    !isAdminArea(path) &&
    path !== ROUTES.miniApp &&
    !hasLaunchParams(window.location.hash)
  );
}

/** Faqat ruxsat etilgan parametrlar, bo'shlari tashlanadi. */
export function eventParams({ grade, subject, topicId }: EventContext) {
  return {
    ...(grade ? { grade } : {}),
    ...(subject ? { subject } : {}),
    ...(topicId ? { topic_id: topicId } : {}),
  };
}

/** So'rov parametrlari (`q`, `page`, tokenlar) va hash'siz manzil; faqat `utm_*` qoladi. */
export function cleanUrl(value: string): string {
  if (!value) return "";
  const url = new URL(value);
  for (const key of [...url.searchParams.keys()]) {
    if (!key.startsWith("utm_")) url.searchParams.delete(key);
  }
  url.hash = "";
  return url.href;
}

const pageFields = () => ({
  page_location: cleanUrl(window.location.href),
  page_referrer: lastLocation ?? cleanUrl(document.referrer),
});

/** gtag.js navbatdan massivni emas, aynan `arguments` obyektini kutadi. */
const push: (...args: unknown[]) => void = function () {
  // eslint-disable-next-line prefer-rest-params
  (window.dataLayer ??= []).push(arguments);
};

const SETTINGS = {
  send_page_view: false,
  allow_google_signals: false,
  allow_ad_personalization_signals: false,
};

/**
 * Birinchi chaqiruvda sozlamalar navbatga tushadi, shuning uchun erta event yo'qolmaydi. `set` aynan
 * `js` dan oldin turishi shart: teg `js` da o'zini o'zi sozlaydi va sahifadagi `config` ni takror deb
 * tashlab yuborishi mumkin — unda to'liq manzilli avtomatik `page_view` ketardi.
 */
function gtag(...args: unknown[]) {
  if (!configured) {
    configured = true;
    push("set", { ...pageFields(), ...SETTINGS });
    push("js", new Date());
    push("config", GA_ID, SETTINGS);
  }
  push(...args);
}

/** Skript yuklangach kuzatilmaydigan sahifaga o'tilsa ham GA jim turadi. */
export function setTracking(tracked: boolean) {
  if (GA_ID) window[`ga-disable-${GA_ID}`] = !tracked;
}

/** `set` — GA'ning o'z eventlari (scroll, tashqi havola) ham tozalangan manzilni oladi. */
export function trackPageView() {
  const fields = pageFields();
  gtag("set", fields);
  gtag("event", "page_view", fields);
  lastLocation = fields.page_location;
}

export function trackEvent(name: AnalyticsEvent, context: EventContext = {}) {
  if (!isAnalyticsHost()) return;
  gtag("event", name, {
    ...eventParams(context),
    page_location: cleanUrl(window.location.href),
  });
}
