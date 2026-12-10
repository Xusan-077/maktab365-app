import { describe, expect, it } from "vitest";
import {
  customizedTypes,
  mergeLayouts,
  clampBox,
  elementParts,
  elementValue,
  LAYOUT_TYPES,
  ELEMENT_DEFS,
  fontPx,
  hasSavedLayout,
  resolveSlideLayout,
  sameLayouts,
  snapAxis,
} from "./layout";

describe("slayd maketi", () => {
  it("saqlangan maket bo'lmasa standart: hamma element ko'rinadi", () => {
    const layout = resolveSlideLayout("title", null);
    expect(Object.keys(layout)).toEqual(["title", "subtitle"]);
    expect(layout.title.visible).toBe(true);
    expect(layout.title.style?.autoFit).toBe(true);
    expect(hasSavedLayout("title", null)).toBe(false);
    expect(hasSavedLayout("title", {})).toBe(false);
  });

  it("saqlangan element standartning ustiga yoziladi, qolgani standart", () => {
    const saved = {
      title: {
        title: { x: 1, y: 2, w: 30, h: 10, visible: false, style: { color: "#FF0000" } },
      },
    };
    const layout = resolveSlideLayout("title", saved);
    expect(layout.title).toMatchObject({ x: 1, y: 2, w: 30, h: 10, visible: false });
    expect(layout.title.style).toMatchObject({ color: "#FF0000", fontWeight: 700 });
    expect(layout.subtitle.x).toBe(ELEMENT_DEFS.title[1].box.x);
    expect(hasSavedLayout("title", saved)).toBe(true);
    expect(hasSavedLayout("table", { table: { a: layout.title } })).toBe(false); // noma'lum tur
  });

  it("matn: JSON'dan, bo'lmasa namuna; ro'yxat belgi/raqam bilan", () => {
    const [title, items] = ELEMENT_DEFS.plan;
    const empty = { type: "plan", items: [] };
    expect(elementValue(title, empty)).toBe("Dars rejasi");
    expect(elementValue(items, empty)).toBe("");
    expect(elementValue(items, empty, true)).toBe("1. Birinchi band\n2. Ikkinchi band");
    expect(elementValue(items, { type: "plan", items: ["A", " ", "B"] })).toBe("1. A\n2. B");
    const [, points] = ELEMENT_DEFS.points;
    expect(elementValue(points, { type: "points", items: ["A"] })).toBe("• A");
  });

  it("clampBox slayddan chiqarmaydi", () => {
    expect(clampBox({ x: 95, y: -3, w: 20, h: 200 })).toEqual({ x: 80, y: 0, w: 20, h: 100 });
    expect(clampBox({ x: 10, y: 10, w: 0, h: 0 })).toMatchObject({ w: 1, h: 1 });
  });

  it("snap: chet va markazga yopishadi, uzoq bo'lsa yo'q", () => {
    expect(snapAxis(0.5, 20)).toEqual({ start: 0, line: 0 });
    expect(snapAxis(39.6, 20)).toEqual({ start: 40, line: 50 }); // markaz 49.6 → 50
    expect(snapAxis(79.7, 20)).toEqual({ start: 80, line: 100 }); // o'ng chet
    expect(snapAxis(20, 20)).toBeNull();
  });

  it("shrift o'lchami slayd eniga nisbatan", () => {
    expect(fontPx(5)).toBe(96);
  });

  it("sameLayouts kalit tartibiga bog'liq emas", () => {
    expect(sameLayouts({ a: { x: { x: 1, y: 2, w: 3, h: 4, visible: true } } }, {})).toBe(false);
    const a = { t: { e: { x: 1, y: 2, w: 3, h: 4, visible: true } } };
    const b = { t: { e: { visible: true, h: 4, w: 3, y: 2, x: 1 } } };
    expect(sameLayouts(a, b)).toBe(true);
  });

  it("hamma turda element kalitlari noyob, qutilar slayd ichida", () => {
    expect(LAYOUT_TYPES.length).toBeGreaterThanOrEqual(25);
    for (const type of LAYOUT_TYPES) {
      const defs = ELEMENT_DEFS[type];
      expect(new Set(defs.map((def) => def.key)).size, type).toBe(defs.length);
      for (const def of defs) {
        const { x, y, w, h } = def.box;
        expect(x + w, `${type}.${def.key}`).toBeLessThanOrEqual(100.01);
        expect(y + h, `${type}.${def.key}`).toBeLessThanOrEqual(100.01);
        expect(w).toBeGreaterThan(1);
      }
    }
  });

  const part = (type: string, key: string) => ELEMENT_DEFS[type].find((def) => def.key === key)!;

  it("kartalar: har karta alohida element, sarlavha va matn", () => {
    const slide = {
      type: "cards_3",
      title: "Uch qism",
      items: [
        { title: "Bir", text: "Birinchi" },
        { title: "Ikki", text: "Ikkinchi" },
      ],
    };
    expect(elementParts(part("cards_3", "card_1"), slide)).toEqual({
      head: "Bir",
      text: "Birinchi",
    });
    expect(elementParts(part("cards_3", "card_2"), slide).head).toBe("Ikki");
    expect(elementParts(part("cards_3", "card_3"), slide)).toEqual({ head: "", text: "" });
    // muharrirda bo'sh karta namuna matn bilan
    expect(elementParts(part("cards_3", "card_3"), slide, true).head).toBe("Sarlavha 3");
    expect(part("cards_3", "card_2").index).toBe(2);
    expect(part("cards_3", "card_2").card?.headScale).toBeGreaterThan(1);
  });

  it("taqqoslash, afzallik/kamchilik, avval/keyin: ustun sarlavhasi va bandlar", () => {
    const cmp = {
      type: "comparison_2",
      title: "T",
      left: { title: "A", items: ["a1", "a2"] },
      right: { title: "B", items: ["b1"] },
    };
    const cmp3 = {
      type: "comparison_3",
      title: "T",
      columns: [{ title: "X", items: ["x1"] }],
    };
    expect(elementParts(part("comparison_3", "col_1"), cmp3)).toEqual({ head: "X", text: "• x1" });
    expect(elementParts(part("comparison_2", "col_1"), cmp)).toEqual({
      head: "A",
      text: "• a1\n• a2",
    });
    const pc = { type: "pros_cons", title: "T", pros: ["p"], cons: ["c1", "c2"] };
    expect(elementParts(part("pros_cons", "pros"), pc)).toEqual({
      head: "Afzalliklari",
      text: "• p",
    });
    expect(elementParts(part("pros_cons", "cons"), pc).text).toBe("• c1\n• c2");
    const ba = {
      type: "before_after",
      title: "T",
      before: { items: ["x"] },
      after: { title: "Endi", items: ["y"] },
    };
    expect(elementParts(part("before_after", "before"), ba).head).toBe("Avval");
    expect(elementParts(part("before_after", "after"), ba)).toEqual({ head: "Endi", text: "• y" });
  });

  it("voqea, qadam, raqam", () => {
    const tl = {
      type: "timeline",
      title: "T",
      events: [
        { date: "1991", title: "Mustaqillik", text: "Matn" },
        { date: "1992", text: "Boshqa" },
      ],
    };
    expect(elementParts(part("timeline", "event_1"), tl)).toEqual({
      head: "1991 — Mustaqillik",
      text: "Matn",
    });
    expect(elementParts(part("timeline", "event_2"), tl).head).toBe("1992");
    const steps = { type: "process_steps", title: "T", steps: [{ title: "Boshla", text: "Qil" }] };
    expect(elementParts(part("process_steps", "step_1"), steps)).toEqual({
      head: "1. Boshla",
      text: "Qil",
    });
    const stats = {
      type: "statistics",
      title: "T",
      stats: [{ value: "72%", label: "Suv", text: "Yer yuzi" }],
    };
    expect(elementParts(part("statistics", "stat_1"), stats)).toEqual({
      head: "72%",
      text: "Suv\nYer yuzi",
    });
  });

  it("savollar ro'yxati: eski JSON shakli ham o'qiladi; bo'sh joy chizig'i", () => {
    const quiz = { type: "quiz", title: "Q", question: "Bitta savol?" };
    expect(elementValue(part("quiz", "items"), quiz)).toBe("1. Bitta savol?");
    const blanks = { type: "fill_blanks", title: "B", sentences: ["Yer ___ aylanadi"] };
    expect(elementValue(part("fill_blanks", "items"), blanks)).toBe("1. Yer ________ aylanadi");
    // 4+ chiziq ham bitta keng bo'sh joy (backend `_shown` kabi), ortiqcha `_` qolmaydi.
    const long = { type: "fill_blanks", sentences: [{ text: "Yer _____ aylanadi", answer: "x" }] };
    expect(elementValue(part("fill_blanks", "items"), long)).toBe("1. Yer ________ aylanadi");
  });
});

describe("customizedTypes / mergeLayouts", () => {
  const box = { x: 1, y: 2, w: 30, h: 20, visible: true };
  const source = { title: { title: box }, plan: { items: box }, bogus: { a: box }, quote: {} };

  it("faqat sozlangan va ma'lum turlarni sanaydi", () => {
    expect(customizedTypes(source)).toEqual(["title", "plan"]);
    expect(customizedTypes(null)).toEqual([]);
    expect(customizedTypes({})).toEqual([]);
  });

  it("tanlangan turlarni ustiga yozadi, qolganini saqlaydi", () => {
    const target = { title: { title: { ...box, x: 50 } }, summary: { items: box } };
    const merged = mergeLayouts(target, source, ["title"]);
    expect(merged.title.title.x).toBe(1);
    expect(merged.summary).toBe(target.summary);
    expect(merged.plan).toBeUndefined();
    expect(target.title.title.x).toBe(50);
  });

  it("manbada sozlanmagan turni o'tkazib yuboradi va chuqur nusxa oladi", () => {
    const merged = mergeLayouts({}, source, ["plan", "quote", "cards_3"]);
    expect(Object.keys(merged)).toEqual(["plan"]);
    expect(merged.plan).not.toBe(source.plan);
    expect(merged.plan.items).not.toBe(source.plan.items);
  });
});
