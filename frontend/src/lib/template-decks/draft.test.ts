import { describe, expect, it } from "vitest";
import sample from "@/presentation-templates/geografiya/sample.json";
import { ApiError } from "@/lib/api/types";
import { analyzeDraft, deckErrorsFrom, draftTextFrom } from "./draft";

describe("analyzeDraft", () => {
  it("holatlar", () => {
    expect(analyzeDraft("  ").status).toBe("empty");
    expect(analyzeDraft("{ yo'q").status).toBe("parse_error");
    const ok = analyzeDraft(JSON.stringify(sample));
    expect(ok.status).toBe("ok");
    if (ok.status === "ok")
      expect(ok.meta).toEqual({ subject: "geografiya", grade: 9, topic: "Okeanlar va dengizlar" });
  });

  it("xatolarda slaydlar ro'yxati qaytadi (tur nomi uchun)", () => {
    const broken = structuredClone(sample);
    broken.slides[6].items = [...(broken.slides[6].items ?? []), ...(broken.slides[6].items ?? [])];
    const result = analyzeDraft(JSON.stringify(broken));
    expect(result.status).toBe("invalid");
    if (result.status === "invalid") expect(result.errors["slides.6.items"]).toEqual(["too_many"]);
  });

  it("tahrir uchun matn qayta tahlildan o'tadi", () => {
    const text = draftTextFrom({
      subject: "geografiya",
      grade: 9,
      topic: "T",
      slides: sample.slides,
    });
    expect(analyzeDraft(text).status).toBe("ok");
  });
});

describe("deckErrorsFrom", () => {
  it("faqat slayd yo'llarini oladi", () => {
    const error = new ApiError("x", 400, {
      code: "validation_error",
      details: { "slides.1.items": ["too_many"], subject: ["not_found"] },
    });
    expect(deckErrorsFrom(error)).toEqual({ "slides.1.items": ["too_many"] });
    expect(deckErrorsFrom(new ApiError("x", 500))).toBeNull();
  });
});
