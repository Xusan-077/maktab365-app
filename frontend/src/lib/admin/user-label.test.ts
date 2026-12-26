import { describe, expect, it } from "vitest";
import { userContact, userLabel } from "./user-label";

const user = (display_name = "", email: string | null = null, phone = "") => ({
  display_name,
  email,
  phone,
});

describe("userLabel / userContact", () => {
  it("ism → email → telefon → zaxira matn", () => {
    expect(userLabel(user("Ali", "a@b.uz", "+998"), "?")).toBe("Ali");
    expect(userLabel(user("", "a@b.uz", "+998"), "?")).toBe("a@b.uz");
    expect(userLabel(user("", null, "+998"), "?")).toBe("+998");
    expect(userLabel(user(), "?")).toBe("?");
  });

  it("aloqa nomni takrorlamaydi", () => {
    expect(userContact(user("Ali", "a@b.uz"))).toBe("a@b.uz");
    expect(userContact(user("Ali", null, "+998"))).toBe("+998");
    expect(userContact(user("", "a@b.uz", "+998"))).toBe("+998");
    expect(userContact(user("", "a@b.uz"))).toBe("");
  });
});
