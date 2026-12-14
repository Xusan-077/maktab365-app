import { describe, expect, it } from "vitest";
import { isReturnLanding, RETURN_TO_TTL_MS, saveReturnTo, takeReturnTo } from "./return-to";

function memory() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
  };
}

describe("return-to", () => {
  it("saqlaydi va bir marta qaytaradi", () => {
    const store = memory();
    expect(saveReturnTo("/uz/books/yozuvlarim?tur=note", 1000, store)).toBe(true);
    expect(takeReturnTo(2000, store)).toBe("/uz/books/yozuvlarim?tur=note");
    expect(takeReturnTo(2000, store)).toBeNull();
  });

  it("muddati o'tgan yozuv qaytarilmaydi", () => {
    const store = memory();
    saveReturnTo("/uz/books", 1000, store);
    expect(takeReturnTo(1000 + RETURN_TO_TTL_MS + 1, store)).toBeNull();
  });

  it("bosh sahifa saqlanmaydi: kirgach foydalanuvchi o'z paneliga tushadi", () => {
    const store = memory();
    for (const home of ["/", "/uz", "/uz/", "/uz?kirish=1", "/uz-Cyrl"]) {
      expect(saveReturnTo(home, 1, store)).toBe(false);
    }
    expect(saveReturnTo("/uz/textbooks", 1, store)).toBe(true);
    expect(takeReturnTo(2, store)).toBe("/uz/textbooks");
  });

  it("tashqi yoki yaroqsiz yo'l saqlanmaydi", () => {
    const store = memory();
    expect(saveReturnTo("//evil.example", 1, store)).toBe(false);
    expect(saveReturnTo("https://evil.example", 1, store)).toBe(false);
    expect(saveReturnTo("/uz\\evil", 1, store)).toBe(false);
    expect(takeReturnTo(2, store)).toBeNull();
  });

  it("kirish va onboarding sahifalari saqlanmaydi", () => {
    const store = memory();
    for (const path of ["/uz/login", "/uz/login?x=1", "/ru/onboarding", "/uz/kod"]) {
      expect(saveReturnTo(path, 1, store)).toBe(false);
    }
  });

  it("buzilgan qiymat va xotira yo'qligi jim o'tadi", () => {
    const store = memory();
    store.setItem("maktab365-return-to", "{oops");
    expect(takeReturnTo(1, store)).toBeNull();
    expect(saveReturnTo("/uz/books", 1, null)).toBe(false);
    expect(takeReturnTo(1, null)).toBeNull();
  });

  it("faqat panel bosh sahifasi qaytish nuqtasi", () => {
    expect(isReturnLanding("/uz/student")).toBe(true);
    expect(isReturnLanding("/ru/teacher")).toBe(true);
    expect(isReturnLanding("/uz/student/games")).toBe(false);
    expect(isReturnLanding("/uz/books")).toBe(false);
  });
});
