import { describe, expect, it } from "vitest";
import { adminNavFor } from "./admin-nav";

const keys = (role: "editor" | "admin") => adminNavFor(role).map((item) => item.key);
const item = (key: string) => adminNavFor("editor").find((entry) => entry.key === key)!;

describe("adminNavFor", () => {
  it("darsliklar va Kutubxona alohida; foydalanuvchilar faqat admin'ga", () => {
    expect(keys("admin")).toEqual([
      "dashboard",
      "textbooks",
      "library",
      "games",
      "presentations",
      "deckAdd",
      "templates",
      "messages",
      "subjects",
      "stats",
      "users",
    ]);
    expect(keys("editor")).toEqual([
      "dashboard",
      "textbooks",
      "library",
      "games",
      "presentations",
      "deckAdd",
      "templates",
      "messages",
      "subjects",
      "stats",
    ]);
  });

  it("darslik sahifalari faqat «Maktab darsliklari»ni faol qiladi", () => {
    const textbooks = item("textbooks");
    expect(textbooks.href).toBe("/admin/kitoblar");
    expect(textbooks.isActive("/admin/kitoblar")).toBe(true);
    expect(textbooks.isActive("/admin/kitoblar/abc/mavzu/x")).toBe(true);
    expect(textbooks.isActive("/admin/kutubxona")).toBe(false);
    expect(item("library").isActive("/admin/kitoblar")).toBe(false);
  });

  it("O'yinlar bo'limi o'z sahifalarida faol", () => {
    const games = item("games");
    expect(games.href).toBe("/admin/oyinlar");
    expect(games.isActive("/admin/oyinlar/abc")).toBe(true);
    expect(games.isActive("/admin/kitoblar")).toBe(false);
  });

  it("Kutubxona sahifalari faqat «Kutubxona»ni faol qiladi", () => {
    const library = item("library");
    expect(library.isActive("/admin/kutubxona")).toBe(true);
    expect(library.isActive("/admin/kutubxona/turlar")).toBe(true);
    expect(library.isActive("/admin/fanlar")).toBe(false);
    expect(library.isActive("/admin")).toBe(false);
  });
});
