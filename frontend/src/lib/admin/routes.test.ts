import { describe, expect, it } from "vitest";
import { ADMIN_ROUTES, adminGameTopicPath } from "./routes";

describe("o'yin marshrutlari", () => {
  it("ro'yxat va mavzu yo'li (qaytish manzili bilan)", () => {
    expect(ADMIN_ROUTES.games).toBe("/admin/oyinlar");
    expect(adminGameTopicPath("t1")).toBe("/admin/oyinlar/t1");
    expect(adminGameTopicPath("t1", "/admin/oyinlar?sinf=5&tur=erkin")).toBe(
      "/admin/oyinlar/t1?qaytish=%2Fadmin%2Foyinlar%3Fsinf%3D5%26tur%3Derkin",
    );
  });
});
