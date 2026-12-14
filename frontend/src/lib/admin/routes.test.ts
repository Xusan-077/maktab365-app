import { describe, expect, it } from "vitest";
import { ADMIN_ROUTES, adminGameTopicPath } from "./routes";

describe("o'yin marshrutlari", () => {
  it("ro'yxat va mavzu yo'li (qaytish manzili bilan)", () => {
    expect(ADMIN_ROUTES.games).toBe("/admin/games");
    expect(adminGameTopicPath("t1")).toBe("/admin/games/t1");
    expect(adminGameTopicPath("t1", "/admin/games?sinf=5&tur=erkin")).toBe(
      "/admin/games/t1?qaytish=%2Fadmin%2Fgames%3Fsinf%3D5%26tur%3Derkin",
    );
  });
});
