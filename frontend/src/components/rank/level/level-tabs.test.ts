import { describe, expect, it } from "vitest";
import { LEVEL_TABS, tabFromSlug, tabSlug } from "./level-tabs";

describe("level tabs", () => {
  it("slug ↔ tab ikki tomonlama", () => {
    for (const tab of LEVEL_TABS) expect(tabFromSlug(tabSlug(tab))).toBe(tab);
  });

  it("noma'lum qiymat — umumiy", () => {
    expect(tabFromSlug(null)).toBe("overview");
    expect(tabFromSlug("boshqa")).toBe("overview");
  });
});
