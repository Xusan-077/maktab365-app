import { describe, expect, it } from "vitest";
import {
  appBaseOfPath,
  baseHome,
  catalogPath,
  dashboardPath,
  helpPath,
  gradePath,
  pdfBookPath,
  readerPath,
  roleBase,
  safeCallbackPath,
} from "./routes";

describe("appBaseOfPath", () => {
  it("panelni yo'ldan aniqlaydi", () => {
    expect(appBaseOfPath("/student")).toBe("kabinet");
    expect(appBaseOfPath("/student/games")).toBe("kabinet");
    expect(appBaseOfPath("/teacher/help")).toBe("ustoz");
  });

  it("marketing, sozlamalar va o'xshash prefikslarda null", () => {
    expect(appBaseOfPath("/")).toBeNull();
    expect(appBaseOfPath("/textbooks")).toBeNull();
    expect(appBaseOfPath("/settings")).toBeNull();
    expect(appBaseOfPath("/kabinetim")).toBeNull();
    expect(appBaseOfPath("/ustozlar")).toBeNull();
  });
});

describe("yo'llar", () => {
  it("katalog va kitob sahifasi hamma uchun bir xil, ochiq yo'lda", () => {
    expect(catalogPath()).toBe("/textbooks");
    expect(pdfBookPath({ grade: 9, slug: "9-sinf-algebra" })).toBe("/textbooks/9/9-sinf-algebra");
    expect(gradePath(9)).toBe("/textbooks?sinf=9");
    expect(readerPath({ grade: 9, slug: "x" })).toBe("/textbooks/9/x/read");
    expect(readerPath({ grade: 9, slug: "x" }, 1)).toBe("/textbooks/9/x/read");
    expect(readerPath({ grade: 9, slug: "x" }, 12)).toBe("/textbooks/9/x/read?page=12");
  });

  it("baza bosh sahifasi, rolga mos baza va yordam sahifasi", () => {
    expect(baseHome("marketing")).toBe("/");
    expect(baseHome("kabinet")).toBe("/student");
    expect(baseHome("ustoz")).toBe("/teacher");
    expect(roleBase("student")).toBe("kabinet");
    expect(roleBase("teacher")).toBe("ustoz");
    expect(helpPath("kabinet")).toBe("/student/help");
    expect(helpPath("ustoz")).toBe("/teacher/help");
    expect(dashboardPath("teacher")).toBe("/teacher");
  });
});

describe("safeCallbackPath", () => {
  it("faqat ichki yo'llarni qabul qiladi", () => {
    expect(safeCallbackPath("/uz/textbooks")).toBe("/uz/textbooks");
    expect(safeCallbackPath("//evil.example")).toBeUndefined();
    expect(safeCallbackPath("https://evil.example")).toBeUndefined();
    expect(safeCallbackPath("/a\\b")).toBeUndefined();
    expect(safeCallbackPath(null)).toBeUndefined();
  });
});
