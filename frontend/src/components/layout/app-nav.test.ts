import { describe, expect, it } from "vitest";
import { appNavFor } from "./app-nav";

describe("appNavFor", () => {
  it("o'quvchi: Bosh sahifa, Darsliklar, Taqdimotlar; ustoz: Bosh sahifa, Darsliklar, Taqdimotlar, O'yinlarim", () => {
    expect(appNavFor("kabinet").map((item) => item.href)).toEqual([
      "/student",
      "/student/textbooks",
      "/student/presentations",
      "/student/level",
      "/student/mistakes",
      "/student/rating",
    ]);
    expect(appNavFor("ustoz").map((item) => item.href)).toEqual([
      "/teacher",
      "/teacher/textbooks",
      "/teacher/presentations",
      "/teacher/my-games",
      "/teacher/rating",
    ]);
  });

  it("'Darsliklar' panelning o'z katalogi: ochiq sayt katalogida faol emas", () => {
    for (const [base, path] of [
      ["kabinet", "student"],
      ["ustoz", "teacher"],
    ] as const) {
      const textbooks = appNavFor(base).find((item) => item.labelKey.endsWith("textbooks"))!;
      expect(textbooks.href).toBe(`/${path}/textbooks`);
      expect(textbooks.isActive("/textbooks")).toBe(false);
    }
  });

  it("Bosh sahifa faqat o'z yo'lida, bo'limlar ichki yo'llarda faol", () => {
    const [home, textbooks, presentations] = appNavFor("kabinet");
    expect(presentations!.isActive("/student/presentations")).toBe(true);
    expect(textbooks!.isActive("/student/textbooks/9/algebra")).toBe(true);
    expect(home!.isActive("/student")).toBe(true);
    expect(home!.isActive("/student/presentations")).toBe(false);
  });
});
