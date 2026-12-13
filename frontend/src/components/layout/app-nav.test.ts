import { describe, expect, it } from "vitest";
import { appNavFor } from "./app-nav";

describe("appNavFor", () => {
  it("o'quvchi: Bosh sahifa, Darsliklar, Fanlarim, Natijalar, Saqlanganlar; ustoz: Bosh sahifa, Darsliklar, Taqdimotlar, O'yinlarim, Saqlanganlar", () => {
    expect(appNavFor("kabinet").map((item) => item.href)).toEqual([
      "/kabinet",
      "/kabinet/darsliklar",
      "/kabinet/fanlar",
      "/kabinet/natijalar",
      "/kabinet/saqlanganlar",
    ]);
    expect(appNavFor("ustoz").map((item) => item.href)).toEqual([
      "/ustoz",
      "/ustoz/darsliklar",
      "/ustoz/taqdimotlar",
      "/ustoz/oyinlarim",
      "/ustoz/saqlanganlar",
    ]);
  });

  it("'Darsliklar' panelning o'z katalogi: ochiq sayt katalogida faol emas", () => {
    for (const base of ["kabinet", "ustoz"] as const) {
      const textbooks = appNavFor(base).find((item) => item.labelKey.endsWith("textbooks"))!;
      expect(textbooks.href).toBe(`/${base}/darsliklar`);
      expect(textbooks.isActive("/darsliklar")).toBe(false);
    }
  });

  it("Bosh sahifa faqat o'z yo'lida, Saqlanganlar ichki yo'llarda faol", () => {
    const [home, textbooks, , , saved] = appNavFor("kabinet");
    expect(textbooks!.isActive("/kabinet/darsliklar/9/algebra")).toBe(true);
    expect(home!.isActive("/kabinet")).toBe(true);
    expect(home!.isActive("/kabinet/saqlanganlar")).toBe(false);
    expect(saved!.isActive("/kabinet/saqlanganlar")).toBe(true);
  });
});
