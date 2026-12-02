import { describe, expect, it } from "vitest";
import { resolveTopicMaterialsMode } from "./mode";

describe("resolveTopicMaterialsMode", () => {
  it("aniq berilgan qiymat ustun", () => {
    expect(resolveTopicMaterialsMode("http", "mock")).toBe("http");
    expect(resolveTopicMaterialsMode("mock", "mock")).toBe("mock");
  });

  it("production (API http) da o'zgaruvchi berilmasa — mock EMAS (namunaviy xulosa haqiqiy mavzuga chiqmasin)", () => {
    expect(resolveTopicMaterialsMode(undefined, "http")).toBe("http");
    expect(resolveTopicMaterialsMode("", "http")).toBe("http");
  });

  it("http API bilan `mock` faqat aniq so'ralsa ham rad etiladi", () => {
    expect(resolveTopicMaterialsMode("mock", "http")).toBe("http");
  });

  it("butun ilova mock rejimida — mock", () => {
    expect(resolveTopicMaterialsMode(undefined, "mock")).toBe("mock");
  });
});
