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

describe("admin subdomeni", () => {
  it("ADMIN_URL bo'sh — hech narsa o'zgarmaydi", () => {
    expect(go("www.darslik365.uz", "/kirish", "", "")).toBeNull();
    expect(go("localhost:3000", "/admin", "", "")).toBeNull();
    expect(parseOrigin("ftp://x")).toBeNull();
  });

  it("admin domenida: bosh sahifa → /admin, admin hududi o'z joyida", () => {
    expect(go("admin.darslik365.uz", "/")).toBe(`${ADMIN}/uz/admin`);
    expect(go("admin.darslik365.uz", "/kirish", "?callbackUrl=%2Fuz%2Fadmin")).toBeNull();
    expect(go("admin.darslik365.uz", "/admin/oyinlar")).toBeNull();
    expect(go("ADMIN.darslik365.uz", "/parolni-unutdim")).toBeNull();
  });

  it("admin domenida ochiq sahifa → asosiy saytga", () => {
    expect(go("admin.darslik365.uz", "/darsliklar", "?sinf=5")).toBe(
      `${SITE}/uz/darsliklar?sinf=5`,
    );
  });

  it("asosiy saytda admin hududi → admin domeniga", () => {
    expect(go("www.darslik365.uz", "/kirish", "?callbackUrl=%2Fuz%2Fadmin")).toBe(
      `${ADMIN}/uz/kirish?callbackUrl=%2Fuz%2Fadmin`,
    );
    expect(go("www.darslik365.uz", "/admin/kitoblar")).toBe(`${ADMIN}/uz/admin/kitoblar`);
    expect(go("www.darslik365.uz", "/parolni-tiklash", "?token=a")).toBe(
      `${ADMIN}/uz/parolni-tiklash?token=a`,
    );
    expect(go("www.darslik365.uz", "/kabinet")).toBeNull();
    expect(go("www.darslik365.uz", "/administrator")).toBeNull();
  });

  it("admin hududi", () => {
    expect(isAdminArea("/admin")).toBe(true);
    expect(isAdminArea("/kirish")).toBe(true);
    expect(isAdminArea("/darsliklar")).toBe(false);
  });
});
