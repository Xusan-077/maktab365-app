import { describe, expect, it } from "vitest";
import { checkBackgroundFile, fitInside, webpName } from "./background-image";

describe("fitInside", () => {
  it("katta rasmni 1920 × 1080 ichiga nisbat bilan kichraytiradi", () => {
    expect(fitInside(3840, 2160)).toEqual({ width: 1920, height: 1080 });
    expect(fitInside(4000, 4000)).toEqual({ width: 1080, height: 1080 });
    expect(fitInside(6000, 1000)).toEqual({ width: 1920, height: 320 });
  });

  it("kichik rasm kattalashtirilmaydi", () => {
    expect(fitInside(800, 600)).toEqual({ width: 800, height: 600 });
  });
});

describe("checkBackgroundFile", () => {
  it("faqat JPG/PNG/WebP va hajm chegarasi ichida", () => {
    expect(checkBackgroundFile({ type: "image/png", size: 1000 })).toBeNull();
    expect(checkBackgroundFile({ type: "image/gif", size: 1000 })).toBe("unsupported");
    expect(checkBackgroundFile({ type: "application/pdf", size: 1 })).toBe("unsupported");
    expect(checkBackgroundFile({ type: "image/jpeg", size: 16 * 1024 * 1024 })).toBe("tooLarge");
  });
});

describe("webpName", () => {
  it("kengaytma .webp ga almashadi, bo'sh nom — fon", () => {
    expect(webpName("manzara.JPG")).toBe("manzara.webp");
    expect(webpName("a.b.png")).toBe("a.b.webp");
    expect(webpName(".png")).toBe("fon.webp");
  });
});
