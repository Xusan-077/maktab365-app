import { describe, expect, it } from "vitest";
import { safeLink } from "./links";

describe("safeLink", () => {
  it("sayt yo'li — ichki, https — tashqi", () => {
    expect(safeLink("/games")).toEqual({ kind: "internal", href: "/games" });
    expect(safeLink("https://example.uz/a")).toEqual({
      kind: "external",
      href: "https://example.uz/a",
    });
  });

  it.each([
    "javascript:alert(1)",
    "JavaScript:alert(1)",
    "data:text/html,x",
    "http://plain.example",
    "//evil.example",
    "/\\evil.example",
    "https://ok.example\\x",
    "/a b",
    "",
    null,
  ])("rad etiladi: %s", (value) => {
    expect(safeLink(value)).toBeNull();
  });
});
