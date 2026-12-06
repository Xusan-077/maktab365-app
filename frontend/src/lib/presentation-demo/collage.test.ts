import { describe, expect, it } from "vitest";
import { COLLAGES, collageKind, newsLines, tornPolygon } from "./collage";

const points = (polygon: string) => polygon.slice("polygon(".length, -1).split(",").length;

describe("collage", () => {
  it("yirtilgan chekka deterministik va nuqtalar soni o'lchamga bog'liq emas", () => {
    expect(tornPolygon(500, 300, 3)).toBe(tornPolygon(500, 300, 3));
    expect(tornPolygon(500, 300, 3)).not.toBe(tornPolygon(500, 300, 4));
    expect(points(tornPolygon(500, 300, 1))).toBe(points(tornPolygon(1768, 990, 1)));
    expect(newsLines(8)).toEqual(newsLines(8));
  });

  it("slayd turi: title/end o'zi, qolgani — kontent", () => {
    expect(collageKind("title")).toBe("title");
    expect(collageKind("end")).toBe("end");
    expect(collageKind("image-text")).toBe("content");
    expect(collageKind("cards")).toBe("content");
  });

  it("kontent slaydida oq varaq kontent maydonini (120…1800 × 96…992) ≥ 40 px bilan qoplaydi", () => {
    const sheet = COLLAGES.content.sheet;
    expect(sheet.left).toBeLessThanOrEqual(120 - 40);
    expect(sheet.top).toBeLessThanOrEqual(96 - 40);
    expect(sheet.left + sheet.width).toBeGreaterThanOrEqual(1800 + 40);
    expect(sheet.top + sheet.height).toBeGreaterThanOrEqual(992 + 40);
  });

  it("title'da rangli qog'oz matn ustuni (120…1300 × 260…820) ga kirmaydi", () => {
    const { black, kraft, news } = COLLAGES.title;
    for (const box of [black, kraft, news]) {
      const overlapX = box.left < 1300 && box.left + box.width > 120;
      const overlapY = box.top < 820 && box.top + box.height > 260;
      expect(overlapX && overlapY).toBe(false);
    }
  });
});
