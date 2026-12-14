import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import { PRIVATE_PATHS, ROBOTS_DISALLOW } from "./private-paths";

const APP = join(process.cwd(), "src/app/[locale]");
const source = (path: string) => readFileSync(join(APP, path), "utf8");

describe("robots.txt", () => {
  it("shaxsiy, o'qish va API yo'llarini yopadi, sitemap'ni ko'rsatadi", () => {
    const config = robots();
    const rule = Array.isArray(config.rules) ? config.rules[0] : config.rules;
    const disallow = [rule.disallow].flat();
    for (const path of ["/api/", "/*/admin", "/*/student", "/*/teacher", "/*/login", "/*/read"]) {
      expect(disallow).toContain(path);
    }
    expect(disallow).toEqual(ROBOTS_DISALLOW);
    expect(String(config.sitemap)).toMatch(/\/sitemap\.xml$/);
    expect(PRIVATE_PATHS.length).toBeGreaterThan(5);
  });
});

describe("noindex sahifalar", () => {
  const NOINDEX_PAGES = [
    "(reader)/textbooks/[sinf]/[slug]/read/page.tsx",
    "(reader)/textbooks/[sinf]/[slug]/presentation/[mavzu]/page.tsx",
    "(reader)/library/[ref]/read/page.tsx",
    "(login)/login/page.tsx",
    "(auth)/onboarding/page.tsx",
    "(auth)/verify-email/page.tsx",
    "(auth)/reset-password/page.tsx",
    "(auth)/forgot-password/page.tsx",
    "(app)/student/page.tsx",
    "(app)/teacher/page.tsx",
    "(app)/settings/page.tsx",
    "(play)/games/[topicSlug]/[game]/page.tsx",
  ];

  it.each(NOINDEX_PAGES)("%s — robots: noindex", (path) => {
    expect(source(path)).toMatch(/NOINDEX|index:\s*false/);
  });

  it("admin layout hamma admin sahifalarini yopadi", () => {
    expect(source("(admin)/layout.tsx")).toMatch(/index:\s*false,\s*follow:\s*false/);
  });

  it("ommaviy sahifalar noindex emas", () => {
    for (const path of [
      "(marketing)/page.tsx",
      "(marketing)/library/page.tsx",
      "(marketing)/library/[ref]/page.tsx",
    ]) {
      expect(source(path)).not.toMatch(/noindex|index:\s*false|NOINDEX/);
    }
  });

  it("katalog faqat qidiruv natijasida (`?q=`) va bo'sh natijada noindex,follow", () => {
    expect(source("(marketing)/textbooks/page.tsx")).toMatch(
      /noindex = q \|\| \(await isEmptyResult\(filters\)\) \? \("follow" as const\) : undefined/,
    );
  });
});
