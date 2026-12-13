import { describe, expect, it } from "vitest";
import { appNavFor } from "./app-nav";

describe("appNavFor", () => {
  it("o'quvchi: Bosh sahifa, Darsliklar, Taqdimotlar, O'yinlar; ustoz: Bosh sahifa, Darsliklar, Taqdimotlar, O'yinlarim", () => {
    expect(appNavFor("kabinet").map((item) => item.href)).toEqual([
      "/kabinet",
      "/kabinet/darsliklar",
      "/kabinet/taqdimotlar",
      "/kabinet/oyinlar",
    ]);
    expect(appNavFor("ustoz").map((item) => item.href)).toEqual([
      "/ustoz",
      "/ustoz/darsliklar",
      "/ustoz/taqdimotlar",
      "/ustoz/oyinlarim",
    ]);
  });

  it("'Darsliklar' panelning o'z katalogi: ochiq sayt katalogida faol emas", () => {
    for (const base of ["kabinet", "ustoz"] as const) {
      const textbooks = appNavFor(base).find((item) => item.labelKey.endsWith("textbooks"))!;
      expect(textbooks.href).toBe(`/${base}/darsliklar`);
      expect(textbooks.isActive("/darsliklar")).toBe(false);
    }
  });

  it("Bosh sahifa faqat o'z yo'lida, bo'limlar ichki yo'llarda faol", () => {
    const [home, textbooks, presentations, games] = appNavFor("kabinet");
    expect(presentations!.isActive("/kabinet/taqdimotlar")).toBe(true);
    expect(games!.isActive("/kabinet/oyinlar")).toBe(true);
    expect(textbooks!.isActive("/kabinet/darsliklar/9/algebra")).toBe(true);
    expect(home!.isActive("/kabinet")).toBe(true);
    expect(home!.isActive("/kabinet/oyinlar")).toBe(false);
  });
});
