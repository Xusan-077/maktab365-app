import { describe, expect, it } from "vitest";
import { contrastIssues } from "./layout-contrast";
import type { ElementLayout, SlideLayouts } from "./layout";

const theme = { title: { surface: "#101820" }, content: { surface: "#FFFFFF" } } as never;
const element = (color?: string, visible = true): ElementLayout => ({
  x: 10,
  y: 10,
  w: 50,
  h: 10,
  visible,
  style: color ? { color } : {},
});

describe("contrastIssues", () => {
  it("flags explicit colors below 4.5 against the slide kind's background", () => {
    const layouts: SlideLayouts = {
      title: { title: element("#1F2937"), subtitle: element("#FFFFFF") },
      plan: { title: element("#FFFFFF"), items: element("#1F2937") },
    };
    const found = contrastIssues(layouts, theme).map((i) => `${i.type}.${i.key}`);
    expect(found).toEqual(["title.title", "plan.title"]);
  });

  it("ignores elements without explicit color, hidden ones and unknown types", () => {
    const layouts: SlideLayouts = {
      plan: { title: element(undefined), items: element("#FFFFFF", false) },
      nonexistent: { x: element("#FFFFFF") },
    };
    expect(contrastIssues(layouts, theme)).toEqual([]);
  });
});
