import { describe, expect, it } from "vitest";
import { ringFrame, ringOrder, ringPercent, ringShift, ringStyle } from "./ring";
import { wallOffset, wallStyle } from "./wall";

const COUNT = 24;
const view = (progress: number) => ({ progress, distance: 6, rise: -2, lean: { x: 0, y: 0 } });
const place = (order: number, progress: number) => order + ringShift(progress, COUNT);
const card = (order: number, progress: number) =>
  ringStyle(place(order, progress), order, COUNT, view(progress));
const numbers = (transform: string) => (transform.match(/-?\d+\.\d+/g) ?? []).map(Number);

describe("kirish lentasi", () => {
  it("kitoblar bitta joydan, bittalab kiradi", () => {
    const entries = Array.from({ length: COUNT }, (_, order) => {
      let progress = 0;
      while (card(order, progress).visibility === "hidden") progress += 0.0005;
      return { progress, place: place(order, progress) };
    });
    entries.slice(1).forEach((entry, i) => {
      expect(entry.progress).toBeGreaterThan(entries[i]!.progress);
      expect(entry.place).toBeCloseTo(entries[0]!.place, 0);
    });
    expect(ringPercent(0)).toBe(0);
    expect(ringPercent(entries.at(-1)!.progress + 0.05)).toBe(100);
  });

  it("lenta bir tomonga yuradi va sakramaydi", () => {
    const steps = Array.from({ length: 501 }, (_, i) => ringShift(i / 500, COUNT));
    steps.slice(1).forEach((value, i) => {
      expect(value).toBeLessThan(steps[i]!);
      expect(steps[i]! - value).toBeLessThan(0.2);
    });
  });

  it.each([14, 24])("oxirida har karta aynan karuseldagi o'rnida (%i ta kitob)", (count) => {
    for (let index = 0; index < count; index += 1) {
      const wall = wallStyle(wallOffset(index, 0, count));
      if (wall.visibility === "hidden") continue;
      const order = ringOrder(index, count);
      const offset = order + ringShift(1, count);
      const style = ringStyle(offset, order, count, view(1));
      const [centre, , , x, z, angle, scale] = numbers(
        style.transform.replace("-0.000", "0.000"),
      ).slice(1);
      const [wallX, wallZ, wallAngle] = numbers(wall.transform);
      expect(style.opacity).toBe("1.000");
      expect(x).toBeCloseTo(wallX!, 2);
      expect(centre! + z!).toBeCloseTo(wallZ!, 2);
      expect(angle).toBeCloseTo(wallAngle!, 2);
      expect(scale).toBe(1);
    }
  });

  it("halqa ekranga sig'adi: torroq bo'lsa uzoqroqda, doim karuseldan tepada", () => {
    const [phone, desktop] = [ringFrame(3.6, 7.3, 6.2), ringFrame(9, 5, 4.4)];
    expect(phone.distance).toBeGreaterThan(desktop.distance);
    expect(Math.max(phone.rise, desktop.rise)).toBeLessThan(-1.5);
  });
});
