import { describe, expect, it } from "vitest";
import { adminNavFor } from "./admin-nav";

const keys = (role: "editor" | "admin") => adminNavFor(role).map((item) => item.key);
const item = (key: string) => adminNavFor("editor").find((entry) => entry.key === key)!;

describe("adminNavFor", () => {
  it("kitoblar bitta band (tablar); foydalanuvchilar faqat admin'ga", () => {
    expect(keys("admin")).toEqual([
      "dashboard",
      "books",
      "games",
      "vocabulary",
      "presentations",
      "messages",
      "subjects",
      "schools",
      "users",
    ]);
    expect(keys("editor")).toEqual([
      "dashboard",
      "books",
      "games",
      "vocabulary",
      "presentations",
      "messages",
      "subjects",
      "schools",
    ]);
  });

  it("«Kitoblar» darslik va Kutubxona sahifalarida faol", () => {
    const books = item("books");
    expect(books.href).toBe("/admin/kitoblar");
    expect(books.isActive("/admin/kitoblar")).toBe(true);
    expect(books.isActive("/admin/kitoblar/abc/mavzu/x")).toBe(true);
    expect(books.isActive("/admin/kutubxona/turlar")).toBe(true);
    expect(books.isActive("/admin/kutubxona/abc")).toBe(true);
    expect(books.isActive("/admin/fanlar")).toBe(false);
    expect(books.isActive("/admin")).toBe(false);
  });

  it("O'yinlar bo'limi o'z sahifalarida faol", () => {
    const games = item("games");
    expect(games.href).toBe("/admin/oyinlar");
    expect(games.isActive("/admin/oyinlar/abc")).toBe(true);
    expect(games.isActive("/admin/kitoblar")).toBe(false);
  });

  it("bo'limlar (ilgari tablar) asosiy band ostida", () => {
    const params = (query: string) => new URLSearchParams(query);
    const books = item("books").children!;
    expect(books.map((child) => child.key)).toEqual(["textbooks", "library", "booksAnalytics"]);
    expect(books[0].isActive("/admin/kitoblar", params(""))).toBe(true);
    expect(books[1].isActive("/admin/kitoblar", params("bolim=kutubxona"))).toBe(true);
    expect(books[1].isActive("/admin/kutubxona/abc", params(""))).toBe(true);
    expect(books[2].isActive("/admin/kitoblar", params("bolim=kutubxona"))).toBe(false);

    const decks = item("presentations");
    expect(decks.isActive("/admin/shablon-maketi")).toBe(true);
    const sections = decks.children!;
    expect(sections.map((child) => child.key)).toEqual(["decks", "templates", "decksAnalytics"]);
    expect(sections[1].isActive("/admin/taqdimotlar", params("bolim=shablonlar"))).toBe(true);
    expect(sections[1].isActive("/admin/shablon-maketi", params("shablon=x"))).toBe(true);
    expect(sections[0].isActive("/admin/taqdimotlar", params(""))).toBe(true);
    expect(sections[2].isActive("/admin/taqdimotlar", params("bolim=analitika"))).toBe(true);

    const games = item("games").children!;
    expect(games[0].isActive("/admin/oyinlar", params(""))).toBe(true);
    expect(games[1].isActive("/admin/oyinlar", params("bolim=mavzular"))).toBe(true);
  });
});
