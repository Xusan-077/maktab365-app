import { describe, expect, it } from "vitest";
import { loginModalPath, readLoginModalRequest, withoutLoginModalParams } from "./login-modal";

describe("kirish modali havolasi", () => {
  it("yo'l: callbackUrl va xato bilan; begona callback tashlanadi", () => {
    expect(loginModalPath()).toBe("/?kirish=1");
    expect(loginModalPath({ callbackUrl: "/uz/student" })).toBe(
      "/?kirish=1&callbackUrl=%2Fuz%2Fstudent",
    );
    expect(loginModalPath({ callbackUrl: "//evil.com", authError: "network_error" })).toBe(
      "/?kirish=1&authError=network_error",
    );
  });

  it("URL'dan o'qish va tozalash", () => {
    const params = new URLSearchParams("kirish=1&callbackUrl=%2Fuz%2Fteacher&authError=x&q=a");
    expect(readLoginModalRequest(params)).toEqual({ callbackUrl: "/uz/teacher", authError: "x" });
    expect(readLoginModalRequest(new URLSearchParams("q=a"))).toBeNull();
    expect(
      readLoginModalRequest(new URLSearchParams("kirish=1&callbackUrl=https://x.com")),
    ).toEqual({ callbackUrl: null, authError: null });
    expect(withoutLoginModalParams(params)).toBe("?q=a");
    expect(withoutLoginModalParams(new URLSearchParams("kirish=1"))).toBe("");
  });
});
