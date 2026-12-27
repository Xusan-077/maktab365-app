import { describe, expect, it } from "vitest";
import nextConfig from "../../../next.config";

describe("olib tashlangan kutubxona manzillari", () => {
  it("katalogga doimiy yo'naltiriladi", async () => {
    const rules = (await nextConfig.redirects?.()) ?? [];
    for (const path of ["library", "kutubxona", "kitoblar"]) {
      for (const source of [
        `/:locale(uz|uz-Cyrl|ru|en)/${path}`,
        `/:locale(uz|uz-Cyrl|ru|en)/${path}/:path*`,
      ]) {
        const rule = rules.find((r) => r.source === source);
        expect(rule, source).toBeDefined();
        expect(rule?.destination).toBe("/:locale/textbooks");
        expect("permanent" in (rule ?? {}) && rule?.permanent).toBe(true);
      }
    }
  });
});
