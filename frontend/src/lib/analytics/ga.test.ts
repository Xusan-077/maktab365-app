// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** Navbat: `[buyruq, ...]`. */
const sent = () => (window.dataLayer ?? []).map((args) => Array.from(args as ArrayLike<unknown>));
const events = () => sent().filter(([command]) => command === "event");

async function load(env: Record<string, string> = {}) {
  vi.resetModules();
  const values = {
    NODE_ENV: "production",
    NEXT_PUBLIC_GA_ID: "G-TEST",
    NEXT_PUBLIC_SITE_URL: window.location.origin,
    ...env,
  };
  for (const [key, value] of Object.entries(values)) vi.stubEnv(key, value);
  return { ...(await import("./ga")), ...(await import("./login")) };
}

beforeEach(() => {
  delete window.dataLayer;
  sessionStorage.clear();
  window.history.replaceState(null, "", "/uz");
});
afterEach(() => vi.unstubAllEnvs());

describe("isTrackedPage", () => {
  it("ochiq sahifalar va panellarda yoqiq", async () => {
    const { isTrackedPage } = await load();
    for (const path of ["/uz", "/uz/textbooks", "/ru/student"]) {
      expect(isTrackedPage(path)).toBe(true);
    }
  });

  it("admin, tokenli sahifalar va Mini App kirishida o'chiq", async () => {
    const { isTrackedPage } = await load();
    for (const path of [
      "/uz/admin",
      "/uz/admin/books",
      "/uz/login",
      "/uz/reset-password",
      "/uz/tg",
    ]) {
      expect(isTrackedPage(path)).toBe(false);
    }
    window.location.hash = "#tgWebAppData=user";
    expect(isTrackedPage("/uz")).toBe(false);
  });

  it("development, boshqa domen va ID'siz o'chiq", async () => {
    const environments: Record<string, string>[] = [
      { NODE_ENV: "development" },
      { NEXT_PUBLIC_SITE_URL: "https://www.darslik365.uz" },
      { NEXT_PUBLIC_GA_ID: "" },
    ];
    for (const env of environments) {
      const { isTrackedPage, trackEvent } = await load(env);
      expect(isTrackedPage("/uz")).toBe(false);
      trackEvent("book_open");
    }
    expect(sent()).toEqual([]);
  });
});

describe("trackEvent", () => {
  it("birinchi eventdan oldin config: avtomatik page_view va signallar o'chiq", async () => {
    const { trackEvent } = await load();
    window.history.replaceState(null, "", "/uz/textbooks?q=Ali&page=3&utm_source=tg#x");
    trackEvent("book_open", { grade: 9, subject: "algebra" });
    const page_location = `${window.location.origin}/uz/textbooks?utm_source=tg`;
    expect(sent().map(([command]) => command)).toEqual(["set", "js", "config", "event"]);
    const settings = {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    };
    expect(sent()[0][1]).toMatchObject({ page_location, ...settings });
    expect(sent()[2]).toEqual(["config", "G-TEST", settings]);
    expect(events()).toEqual([
      ["event", "book_open", { grade: 9, subject: "algebra", page_location }],
    ]);
  });

  it("page_view: tozalangan manzil, oldingi sahifa — referrer", async () => {
    const { trackPageView } = await load();
    const { origin } = window.location;
    window.history.replaceState(null, "", "/uz/textbooks?q=Ali");
    trackPageView();
    window.history.replaceState(null, "", "/uz/games?subject=algebra");
    trackPageView();
    expect(events().at(-1)).toEqual([
      "event",
      "page_view",
      { page_location: `${origin}/uz/games`, page_referrer: `${origin}/uz/textbooks` },
    ]);
  });

  it("ruxsat etilmagan maydonlarni tashlaydi", async () => {
    const { eventParams } = await load();
    const context = { grade: 0, subject: null, topicId: "t1", name: "Ali", email: "a@b.uz" };
    expect(eventParams(context)).toEqual({ topic_id: "t1" });
  });

  it("kuzatilmaydigan sahifada GA o'chiriladi", async () => {
    const { setTracking } = await load();
    setTracking(false);
    expect(window["ga-disable-G-TEST"]).toBe(true);
  });
});

describe("login", () => {
  it("Google'dan qaytganda bir marta, yangi foydalanuvchi va xodimda yuborilmaydi", async () => {
    const { markGoogleLogin, settleGoogleLogin } = await load();
    settleGoogleLogin({ onboarded: true });
    expect(events()).toEqual([]);
    for (const user of [null, { onboarded: false }, { staff: "admin", onboarded: true }]) {
      markGoogleLogin();
      settleGoogleLogin(user);
    }
    expect(events()).toEqual([]);
    markGoogleLogin();
    settleGoogleLogin({ onboarded: true });
    settleGoogleLogin({ onboarded: true });
    expect(events().map(([, name]) => name)).toEqual(["login"]);
  });
});
