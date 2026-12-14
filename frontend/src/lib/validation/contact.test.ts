import { describe, expect, it } from "vitest";
import { createContactSchema, isUzPhone } from "./contact";

describe("aloqa formasi", () => {
  it.each(["+998 90 123-45-67", "998901234567", "90 123 45 67"])("%s — to'g'ri raqam", (value) => {
    expect(isUzPhone(value)).toBe(true);
  });

  it.each(["12345", "+7 900 123 45 67", "99890123456"])("%s — noto'g'ri raqam", (value) => {
    expect(isUzPhone(value)).toBe(false);
  });

  it("ikkala maydon ham bo'sh qolishi mumkin", () => {
    expect(createContactSchema().isValidSync({ phone: "", email: "" })).toBe(true);
  });

  it("noto'g'ri email rad etiladi", () => {
    expect(createContactSchema().isValidSync({ phone: "", email: "ali@" })).toBe(false);
  });
});
