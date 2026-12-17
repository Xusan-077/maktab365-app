import { describe, expect, it } from "vitest";
import { adminHostRedirect, isAdminArea, parseOrigin } from "./admin-host";

const ADMIN = "https://admin.darslik365.uz";
const SITE = "https://www.darslik365.uz";

const go = (host: string, bare: string, search = "", adminUrl = ADMIN) =>
  adminHostRedirect({
    host,
    pathname: bare === "/" ? "/uz" : `/uz${bare}`,
    bare,
    search,
    locale: "uz",
    adminUrl,
    siteUrl: SITE,
  });

describe("Mini App kirishi", () => {
  it("`/tg` ikkala domenda ham joyida qoladi", () => {
    expect(go("admin.darslik365.uz", "/tg")).toBeNull();
    expect(go("www.darslik365.uz", "/tg")).toBeNull();
  });
});

describe("admin subdomeni", () => {
  it("ADMIN_URL bo'sh — hech narsa o'zgarmaydi", () => {
    expect(go("www.darslik365.uz", "/login", "", "")).toBeNull();
    expect(go("localhost:3000", "/admin", "", "")).toBeNull();
    expect(parseOrigin("ftp://x")).toBeNull();
  });

  it("admin domenida: bosh sahifa → /admin, admin hududi o'z joyida", () => {
    expect(go("admin.darslik365.uz", "/")).toBe(`${ADMIN}/uz/admin`);
    expect(go("admin.darslik365.uz", "/login", "?callbackUrl=%2Fuz%2Fadmin")).toBeNull();
    expect(go("admin.darslik365.uz", "/admin/games")).toBeNull();
    expect(go("ADMIN.darslik365.uz", "/forgot-password")).toBeNull();
  });

  it("admin domenida ochiq sahifa → asosiy saytga", () => {
    expect(go("admin.darslik365.uz", "/textbooks", "?sinf=5")).toBe(`${SITE}/uz/textbooks?sinf=5`);
  });

  it("asosiy saytda admin hududi → admin domeniga", () => {
    expect(go("www.darslik365.uz", "/login", "?callbackUrl=%2Fuz%2Fadmin")).toBe(
      `${ADMIN}/uz/login?callbackUrl=%2Fuz%2Fadmin`,
    );
    expect(go("www.darslik365.uz", "/admin/books")).toBe(`${ADMIN}/uz/admin/books`);
    expect(go("www.darslik365.uz", "/reset-password", "?token=a")).toBe(
      `${ADMIN}/uz/reset-password?token=a`,
    );
    expect(go("www.darslik365.uz", "/student")).toBeNull();
    expect(go("www.darslik365.uz", "/administrator")).toBeNull();
  });

  it("admin hududi", () => {
    expect(isAdminArea("/admin")).toBe(true);
    expect(isAdminArea("/login")).toBe(true);
    expect(isAdminArea("/textbooks")).toBe(false);
  });
});
