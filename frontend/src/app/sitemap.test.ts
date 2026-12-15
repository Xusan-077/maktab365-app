import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/pdf-books/server", () => ({
  getAllBooks: async () => [
    { slug: "9-sinf-algebra", grade: 9, unverified: false, published_at: "2026-10-01T00:00:00Z" },
    { slug: "yashirin", grade: 9, unverified: true, published_at: null },
  ],
}));
vi.mock("@/lib/books/server", () => ({
  getAllLibraryBooks: async () => [{ slug: "otkan-kunlar", created_at: "2026-09-01T00:00:00Z" }],
}));
vi.mock("@/lib/games/server", () => ({
  getGameTopics: async () => [{ slug: "1-kvadrat-funksiya-30b4b657799d" }],
}));

import sitemap from "./sitemap";

describe("sitemap", () => {
  it("bo'lim sahifalari 4 tilda, har yozuvda 4 til alternates; yashirin kitob yo'q", async () => {
    const entries = await sitemap();
    const urls = entries.map((entry) => entry.url);
    expect(urls.some((url) => url.endsWith("/uz/textbooks/9/9-sinf-algebra"))).toBe(true);
    expect(urls.some((url) => url.endsWith("/ru/library/otkan-kunlar"))).toBe(true);
    expect(urls.some((url) => url.endsWith("/uz-Cyrl/library"))).toBe(true);
    expect(urls.some((url) => url.includes("yashirin"))).toBe(false);
    expect(new Set(urls).size).toBe(urls.length);
    const lib = entries.find((entry) => entry.url.endsWith("/uz/library/otkan-kunlar"));
    expect(lib?.lastModified).toBe("2026-09-01T00:00:00Z");
    expect(Object.keys(lib?.alternates?.languages ?? {}).sort()).toEqual(
      ["en", "ru", "uz", "uz-Cyrl", "x-default"].sort(),
    );
    expect(lib?.alternates?.languages?.["x-default"]).toMatch(/\/uz\/library\/otkan-kunlar$/);
  });

  it("kitob, kutubxona va o'yin sahifalari faqat uz va ru'da", async () => {
    const urls = (await sitemap()).map((entry) => entry.url);
    for (const path of [
      "/games/1-kvadrat-funksiya-30b4b657799d",
      "/textbooks/9/9-sinf-algebra",
      "/library/otkan-kunlar",
    ]) {
      const found = urls.filter((url) => url.endsWith(path));
      expect(found.map((url) => new URL(url).pathname.split("/")[1]).sort()).toEqual(["ru", "uz"]);
    }
    expect(urls.some((url) => url.endsWith("/en/games"))).toBe(true);
  });

  it("faqat kitobi bor sinflar sitemap'da", async () => {
    const urls = (await sitemap()).map((entry) => entry.url);
    expect(urls.some((url) => url.endsWith("/uz/textbooks?sinf=9"))).toBe(true);
    expect(urls.some((url) => url.endsWith("/uz/textbooks?sinf=11"))).toBe(false);
  });

  it("shaxsiy sahifalar sitemap'da yo'q", async () => {
    const urls = (await sitemap()).map((entry) => entry.url).join("\n");
    for (const path of ["/admin", "/student", "/login", "/read", "/yozuvlarim"]) {
      expect(urls).not.toContain(path);
    }
  });
});
