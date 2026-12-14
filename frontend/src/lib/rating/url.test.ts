import { describe, expect, it } from "vitest";
import { ratingHref, ratingParams } from "./url";

describe("reyting URL", () => {
  it("sukut: shu oy, viloyatlar", () => {
    expect(ratingParams(new URLSearchParams())).toMatchObject({ period: "month" });
    expect(ratingHref("/kabinet/reyting", "month")).toBe("/kabinet/reyting");
  });

  it("sinf bitta parametr bo'lib yuradi", () => {
    const href = ratingHref("/kabinet/reyting", "all", { maktab: "s-1", sinf: "5-other" });
    expect(href).toBe("/kabinet/reyting?maktab=s-1&sinf=5-other&davr=all");
    expect(ratingParams(new URLSearchParams(href.split("?")[1]))).toMatchObject({
      period: "all",
      school: "s-1",
      grade: 5,
      class_letter: "other",
    });
  });
});
