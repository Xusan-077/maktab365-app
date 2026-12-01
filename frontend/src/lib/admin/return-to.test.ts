import { describe, expect, it } from "vitest";
import { safeAdminReturn } from "./return-to";

const FALLBACK = "/admin/oyinlar";

describe("safeAdminReturn", () => {
  it("admin ichidagi nisbiy yo'lni (query bilan) qaytaradi", () => {
    expect(safeAdminReturn("/admin/oyinlar?sinf=5", FALLBACK)).toBe("/admin/oyinlar?sinf=5");
    expect(safeAdminReturn("/admin/kitoblar/b1/mavzu/c1", FALLBACK)).toBe(
      "/admin/kitoblar/b1/mavzu/c1",
    );
    expect(safeAdminReturn("/admin", FALLBACK)).toBe("/admin");
  });

  it("tashqi, protokolsiz va admin'dan tashqari yo'llarni rad etadi", () => {
    for (const raw of [
      "https://evil.com",
      "//evil.com/admin",
      "/\evil.com",
      "/games",
      "/adminx",
      "admin/oyinlar",
      "javascript:alert(1)",
      "",
      null,
    ]) {
      expect(safeAdminReturn(raw, FALLBACK)).toBe(FALLBACK);
    }
  });
});
