import { describe, expect, it } from "vitest";
import { resolveAuthRedirect, type RedirectSession } from "./redirects";

const student = (onboarded = true): RedirectSession => ({ user: { role: "student", onboarded } });
const teacher: RedirectSession = { user: { role: "teacher", onboarded: true } };
const go = (path: string, session: RedirectSession | null) =>
  resolveAuthRedirect({ path, returnTo: `/uz${path}`, session });

describe("resolveAuthRedirect", () => {
  it("kirmagan: o'quvchi/teacher sahifalari va onboarding → bosh sahifa + kirish modali", () => {
    expect(go("/student/textbooks", null)).toBe(
      "/?kirish=1&callbackUrl=%2Fuz%2Fstudent%2Ftextbooks",
    );
    expect(go("/teacher", null)).toBe("/?kirish=1&callbackUrl=%2Fuz%2Fteacher");
    expect(go("/settings", null)).toMatch(/^\/\?kirish=1&/);
    expect(go("/onboarding", null)).toMatch(/^\/\?kirish=1&/);
  });

  it("kirmagan: ochiq sahifalarga tegmaydi", () => {
    for (const path of ["/", "/textbooks", "/login", "/forgot-password", "/kabinetlar"]) {
      expect(go(path, null)).toBeNull();
    }
  });

  it("onboarding tugamagan → /onboarding (panel, sozlamalar, kirish sahifasidan)", () => {
    expect(go("/student", student(false))).toBe("/onboarding");
    expect(go("/teacher/mavzular", student(false))).toBe("/onboarding");
    expect(go("/settings", student(false))).toBe("/onboarding");
    expect(go("/login", student(false))).toBe("/onboarding");
    expect(go("/onboarding", student(false))).toBeNull();
    expect(go("/textbooks", student(false))).toBeNull();
  });

  it("onboarding tugagan: onboarding va kirishdan rol paneliga", () => {
    expect(go("/onboarding", student())).toBe("/student");
    expect(go("/login", teacher)).toBe("/teacher");
  });

  it("rolga qarab: o'quvchi /teacher dan /student ga, o'qituvchi aksincha", () => {
    expect(go("/teacher/mavzular", student())).toBe("/student");
    expect(go("/student/textbooks", teacher)).toBe("/teacher");
    expect(go("/student/textbooks", student())).toBeNull();
    expect(go("/teacher", teacher)).toBeNull();
    expect(go("/settings", teacher)).toBeNull();
  });

  it("rol/onboarding maydonlari yo'q sessiya: yo'naltirilmaydi", () => {
    expect(go("/student", { user: {} })).toBeNull();
  });

  it("editor: onboarding tugamagan bo'lsa ham /admin ochiladi, kirish sahifasidan → /admin", () => {
    for (const onboarded of [true, false]) {
      const editor: RedirectSession = { user: { role: "teacher", staff: "editor", onboarded } };
      expect(go("/admin", editor)).toBeNull();
      expect(go("/admin/books", editor)).toBeNull();
      expect(go("/login", editor)).toBe("/admin");
    }
  });

  it("admin: ochiq saytni oddiy foydalanuvchidek ko'radi (yo'naltirilmaydi)", () => {
    const admin: RedirectSession = { user: { role: "teacher", staff: "admin", onboarded: true } };
    for (const path of [
      "/",
      "/textbooks",
      "/textbooks/9/9-sinf-algebra",
      "/textbooks/9/9-sinf-algebra/read",
      "/subjects",
      "/help",
      "/admin",
      "/admin/books",
      "/admin/messages",
    ]) {
      expect(go(path, admin), path).toBeNull();
    }
  });

  it("admin: o'quvchi/teacher panellari, kirish va onboarding → /admin (onboarding'siz)", () => {
    const admin: RedirectSession = { user: { role: "teacher", staff: "admin", onboarded: true } };
    for (const path of [
      "/student",
      "/student/textbooks",
      "/teacher",
      "/settings",
      "/login",
      "/onboarding",
    ]) {
      expect(go(path, admin), path).toBe("/admin");
    }
    // `onboarded` false bo'lsa ham onboarding'ga yuborilmaydi; ochiq sayt ochiq.
    const fresh: RedirectSession = { user: { role: "teacher", staff: "admin", onboarded: false } };
    expect(go("/admin", fresh)).toBeNull();
    expect(go("/textbooks", fresh)).toBeNull();
    expect(go("/student", fresh)).toBe("/admin");
  });

  it("editor admin emas: sayt va panellarga kirishda cheklanmaydi", () => {
    const editor: RedirectSession = { user: { role: "teacher", staff: "editor", onboarded: true } };
    expect(go("/textbooks", editor)).toBeNull();
    expect(go("/teacher", editor)).toBeNull();
  });

  it("/admin: kirmagan → kirish; editor/admin o'z joyida, panel redirect'i tegmaydi", () => {
    expect(go("/admin/books", null)).toBe("/login?callbackUrl=%2Fuz%2Fadmin%2Fbooks");
    const editor: RedirectSession = { user: { role: "teacher", staff: "editor", onboarded: true } };
    expect(go("/admin", editor)).toBeNull();
    expect(go("/admin/books", student())).toBeNull(); // rolni proxy emas, StaffGate hal qiladi
    expect(go("/admin", student(false))).toBe("/onboarding");
  });
});
