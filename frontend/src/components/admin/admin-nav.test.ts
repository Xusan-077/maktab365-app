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

  it("«Dizayn mavsumi» faqat asosiy adminga", () => {
    expect(adminNavFor("admin", true).map((entry) => entry.key)).toContain("season");
    expect(keys("admin")).not.toContain("season");
    expect(adminNavFor("editor").map((entry) => entry.key)).not.toContain("season");
  });

  it("«Kitoblar» darslik sahifalarida faol", () => {
    const books = item("books");
    expect(books.href).toBe("/admin/books");
    expect(books.isActive("/admin/books")).toBe(true);
    expect(books.isActive("/admin/books/abc/topic/x")).toBe(true);
    expect(books.isActive("/admin/subjects")).toBe(false);
    expect(books.isActive("/admin")).toBe(false);
  });

  it("O'yinlar bo'limi o'z sahifalarida faol", () => {
    const games = item("games");
    expect(games.href).toBe("/admin/games");
    expect(games.isActive("/admin/games/abc")).toBe(true);
    expect(games.isActive("/admin/books")).toBe(false);
  });

  it("bo'limlar (ilgari tablar) asosiy band ostida", () => {
    const params = (query: string) => new URLSearchParams(query);
    const books = item("books").children!;
    expect(books.map((child) => child.key)).toEqual(["textbooks", "booksAnalytics"]);
    expect(books[0].isActive("/admin/books", params(""))).toBe(true);
    expect(books[1].isActive("/admin/books", params("bolim=analitika"))).toBe(true);
    expect(books[1].isActive("/admin/books", params(""))).toBe(false);

    const decks = item("presentations");
    expect(decks.isActive("/admin/template-layout")).toBe(true);
    const sections = decks.children!;
    expect(sections.map((child) => child.key)).toEqual(["decks", "templates", "decksAnalytics"]);
    expect(sections[1].isActive("/admin/presentations", params("bolim=shablonlar"))).toBe(true);
    expect(sections[1].isActive("/admin/template-layout", params("shablon=x"))).toBe(true);
    expect(sections[0].isActive("/admin/presentations", params(""))).toBe(true);
    expect(sections[2].isActive("/admin/presentations", params("bolim=analitika"))).toBe(true);

    const users = adminNavFor("admin").find((entry) => entry.key === "users")!.children!;
    expect(users[0].isActive("/admin/users", params("role=teacher"))).toBe(true);
    expect(users[1].isActive("/admin/users", params("bolim=analitika"))).toBe(true);
    expect(users[0].isActive("/admin/users", params("bolim=analitika"))).toBe(false);

    const games = item("games").children!;
    expect(games[0].isActive("/admin/games", params(""))).toBe(true);
    expect(games[1].isActive("/admin/games", params("bolim=mavzular"))).toBe(true);
  });
});
