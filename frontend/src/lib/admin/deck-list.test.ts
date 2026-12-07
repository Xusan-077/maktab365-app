import { describe, expect, it } from "vitest";
import {
  deckAdminSection,
  deckListQuery,
  deckSectionQuery,
  hasDeckFilters,
  parseDeckListParams,
  serializeDeckListParams,
} from "./deck-list";

const raw = (query: string) => new URLSearchParams(query);

describe("deck-list — admin taqdimotlar filtrlari", () => {
  it("URL → filtrlar → URL (kanonik tartib)", () => {
    const params = parseDeckListParams(
      raw("sahifa=2&fan=algebra&sinf=9&holat=qoralama&tur=pptx&q=%20kvadrat%20"),
    );
    expect(params).toEqual({
      search: "kvadrat",
      kind: "pptx",
      status: "draft",
      grade: 9,
      subject: "algebra",
      page: 2,
    });
    expect(serializeDeckListParams(params)).toBe(
      "?q=kvadrat&tur=pptx&holat=qoralama&sinf=9&fan=algebra&sahifa=2",
    );
  });

  it("noto'g'ri qiymatlar tashlanadi, 1-sahifa yozilmaydi", () => {
    const params = parseDeckListParams(raw("tur=x&holat=y&sinf=12&fan=A%20B&sahifa=0"));
    expect(params).toEqual({});
    expect(serializeDeckListParams({ page: 1 })).toBe("");
    expect(hasDeckFilters(params)).toBe(false);
    expect(hasDeckFilters({ grade: 5 })).toBe(true);
  });

  it("tur API manbasiga o'giriladi: PPTX = json, kod = template", () => {
    expect(deckListQuery({ kind: "pptx" }).source).toBe("json");
    expect(deckListQuery(parseDeckListParams(raw("tur=kod"))).source).toBe("template");
    expect(deckListQuery({}).page).toBe(1);
  });

  it("bo'limlar: standart ro'yxat, shablonlar va analitika", () => {
    expect(deckAdminSection(raw(""))).toBe("list");
    expect(deckAdminSection(raw("bolim=shablonlar"))).toBe("templates");
    expect(deckAdminSection(raw("bolim=analitika"))).toBe("analytics");
    expect(deckSectionQuery("analytics")).toBe("?bolim=analitika");
    expect(deckSectionQuery("list")).toBe("");
  });
});
