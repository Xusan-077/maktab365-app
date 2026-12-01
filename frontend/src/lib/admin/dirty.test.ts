import { describe, expect, it } from "vitest";
import { countDirtyGroups } from "./dirty";

const GROUPS = { main: ["title", "grade"], chapters: ["chapters"], cover: ["cover"] } as const;

describe("countDirtyGroups", () => {
  it("o'zgargan guruhlarni sanaydi (ichma-ich obyekt va massiv)", () => {
    expect(countDirtyGroups({ title: { uz: true }, chapters: [{ title: true }] }, GROUPS)).toBe(2);
  });

  it("bo'sh va false barglar — 0", () => {
    expect(countDirtyGroups({}, GROUPS)).toBe(0);
    expect(countDirtyGroups({ title: { uz: false }, chapters: [] }, GROUPS)).toBe(0);
  });

  it("nuqtali yo'lni qo'llab-quvvatlaydi", () => {
    expect(
      countDirtyGroups(
        { details: { description: true } },
        { description: ["details.description"] },
      ),
    ).toBe(1);
  });
});
