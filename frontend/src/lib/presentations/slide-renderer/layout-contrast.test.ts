import { describe, expect, it } from "vitest";
import { contrastIssues, fixContrast } from "./layout-contrast";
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

describe("contrastIssues — turning o'z foni", () => {
  it("kontrast turning o'z fonining yorqinligiga qarab hisoblanadi", () => {
    const layouts: SlideLayouts = { plan: { title: element("#FFFFFF") } };
    // oddiy slayd (oq fon) — oq matn o'qilmaydi
    expect(contrastIssues(layouts, theme)).toHaveLength(1);
    // o'z foni to'q — endi muammo yo'q
    expect(contrastIssues(layouts, theme, { plan: { mode: "color", color: "#101820" } })).toEqual(
      [],
    );
    // to'q fon ustida oq qatlam — yana o'qilmaydi
    expect(
      contrastIssues(layouts, theme, {
        plan: {
          mode: "color",
          color: "#101820",
          overlay: { color: "#FFFFFF", opacity: 0.9 },
        },
      }),
    ).toHaveLength(1);
  });
});

describe("fixContrast", () => {
  it("faqat kontrasti past matn ranglarini fonda o'qiladigan qilib suradi", () => {
    const layouts: SlideLayouts = {
      plan: { title: element("#FFFFFF"), items: element("#1F2937") },
    };
    const fixed = fixContrast(layouts, theme);
    expect(contrastIssues(fixed, theme)).toEqual([]);
    expect(fixed.plan!.title!.style!.color).toBe("#1F2937");
    expect(fixed.plan!.items).toBe(layouts.plan!.items); // tegilmagan element o'zgarmaydi
    expect(fixed.plan!.title!.x).toBe(10); // joylashuv saqlanadi
  });

  it("muammo yo'q — o'sha obyektning o'zi qaytadi", () => {
    const layouts: SlideLayouts = { plan: { title: element("#1F2937") } };
    expect(fixContrast(layouts, theme)).toBe(layouts);
  });

  it("o'z fonini hisobga oladi", () => {
    const layouts: SlideLayouts = { plan: { title: element("#1F2937") } };
    const backgrounds = { plan: { mode: "color", color: "#101820" } } as const;
    const fixed = fixContrast(layouts, theme, backgrounds);
    expect(fixed.plan!.title!.style!.color).toBe("#FFFFFF");
  });
});
