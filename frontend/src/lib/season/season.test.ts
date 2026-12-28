import { describe, expect, it } from "vitest";
import { holidayAt, seasonAt } from "./season";

describe("seasonAt", () => {
  it("har oy o'z mavsumida", () => {
    const seasons = Array.from({ length: 12 }, (_, month) =>
      seasonAt(new Date(Date.UTC(2026, month, 15))),
    );
    expect(seasons).toEqual([
      ...["winter", "winter", "spring", "spring", "spring", "summer"],
      ...["summer", "summer", "autumn", "autumn", "autumn", "winter"],
    ]);
  });

  it("oy chegarasi Toshkent vaqti bilan", () => {
    expect(seasonAt(new Date("2026-02-28T18:59:59Z"))).toBe("winter");
    expect(seasonAt(new Date("2026-02-28T19:00:00Z"))).toBe("spring");
    expect(seasonAt(new Date("2026-12-31T19:00:00Z"))).toBe("winter");
  });
});

describe("holidayAt", () => {
  it.each([
    ["2026-12-19T18:59:59Z", null],
    ["2026-12-19T19:00:00Z", "new-year"],
    ["2027-01-10T18:59:59Z", "new-year"],
    ["2027-01-10T19:00:00Z", null],
  ])("yangi yil 20-dekabr – 10-yanvar (Toshkent): %s → %s", (date, holiday) => {
    expect(holidayAt("winter", new Date(date))).toBe(holiday);
  });

  it.each([
    ["spring", "2027-03-17T18:59:59Z", null],
    ["spring", "2027-03-17T19:00:00Z", "navruz"],
    ["spring", "2027-03-24T18:59:59Z", "navruz"],
    ["spring", "2027-03-24T19:00:00Z", null],
    ["autumn", "2026-08-31T19:00:00Z", "knowledge-day"],
    ["autumn", "2026-09-07T18:59:59Z", "knowledge-day"],
    ["autumn", "2026-09-07T19:00:00Z", null],
  ] as const)(
    "Navro'z 18–24-mart, Bilimlar kuni 1–7-sentabr: %s %s → %s",
    (season, date, holiday) => {
      expect(holidayAt(season, new Date(date))).toBe(holiday);
    },
  );

  it("boshqa mavsum tanlangan bo'lsa bayram yo'q", () => {
    expect(holidayAt("summer", new Date("2026-12-31T00:00:00Z"))).toBeNull();
  });
});
