import { describe, expect, it } from "vitest";
import {
  adminMiniAppUrl,
  detectMiniApp,
  hasLaunchParams,
  isLinkCode,
  markMiniApp,
  miniAppPanel,
  normalizeLinkCode,
  showBackButton,
} from "./mini-app";

const memory = (initial: Record<string, string> = {}) => {
  const data = { ...initial };
  return {
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => void (data[key] = value),
  };
};

describe("detectMiniApp", () => {
  it("oddiy sayt — Mini App emas", () => {
    expect(detectMiniApp("", memory())).toBe(false);
    expect(detectMiniApp("#section", memory())).toBe(false);
  });

  it("Telegram hash'i bor — Mini App va keyingi sahifalarda eslab qolinadi", () => {
    const storage = memory();
    expect(detectMiniApp("#tgWebAppData=x&tgWebAppPlatform=ios", storage)).toBe(true);
    expect(detectMiniApp("", storage)).toBe(true);
  });

  it("Telegram skripti oddiy brauzerda yozgan parametrlarga tayanilmaydi", () => {
    expect(detectMiniApp("", memory({ __telegram__initParams: "{}" }))).toBe(false);
  });

  it("initData tasdiqlangach belgilanadi", () => {
    const storage = memory();
    markMiniApp(storage);
    expect(detectMiniApp("", storage)).toBe(true);
  });

  it("hash tekshiruvi", () => {
    expect(hasLaunchParams("#tgWebAppData=a")).toBe(true);
    expect(hasLaunchParams("#x=1&tgWebAppPlatform=android")).toBe(true);
    expect(hasLaunchParams("#nottgWebAppData=a")).toBe(false);
  });
});

describe("miniAppPanel", () => {
  const admin = "https://admin.darslik365.uz";
  it("ADMIN_URL yo'q — bitta domen", () => expect(miniAppPanel("localhost:3000", "")).toBe("any"));
  it("admin domeni", () => expect(miniAppPanel("Admin.darslik365.uz", admin)).toBe("admin"));
  it("asosiy domen", () => expect(miniAppPanel("darslik365.uz", admin)).toBe("site"));
});

describe("adminMiniAppUrl", () => {
  it("initData hash'da, serverga ketmaydi", () => {
    const url = adminMiniAppUrl("https://admin.darslik365.uz/", "uz", {
      initData: "user=%7B%7D&hash=ab",
      platform: "ios",
      version: "8.0",
      themeParams: { bg_color: "#fff" },
    });
    const [path, hash] = url.split("#");
    expect(path).toBe("https://admin.darslik365.uz/uz/tg");
    const params = new URLSearchParams(hash);
    expect(params.get("tgWebAppData")).toBe("user=%7B%7D&hash=ab");
    expect(params.get("tgWebAppPlatform")).toBe("ios");
  });
});

describe("ulash kodi", () => {
  it("katta-kichik harf va tireni e'tiborsiz qoldiradi", () => {
    expect(normalizeLinkCode("ab3d-ef9h")).toBe("AB3DEF9H");
    expect(isLinkCode("ab3d-ef9h")).toBe(true);
    expect(isLinkCode("ab3d")).toBe(false);
  });
});

describe("showBackButton", () => {
  it("panel bosh sahifalarida yashirin", () => {
    for (const path of ["/uz", "/uz/tg", "/ru/student", "/uz-Cyrl/teacher/", "/en/admin"]) {
      expect(showBackButton(path)).toBe(false);
    }
  });
  it("ichki sahifalarda ko'rinadi", () => {
    expect(showBackButton("/uz/student/textbooks")).toBe(true);
    expect(showBackButton("/uz/textbooks/9/algebra/read")).toBe(true);
  });
});
