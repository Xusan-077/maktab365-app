import { describe, expect, it } from "vitest";
import { ratingQuery, ratingState } from "./tabs";

const state = (query: string) => ratingState(new URLSearchParams(query));
const query = (from: string, next: Parameters<typeof ratingQuery>[1]) =>
  ratingQuery(new URLSearchParams(from), next).toString();

describe("ratingState", () => {
  it("bo'sh — global, O'zbekiston", () => {
    expect(state("")).toEqual({ tab: "global", scope: "country" });
  });

  it("tab va doira URL'dan", () => {
    expect(state("doira=tuman")).toEqual({ tab: "global", scope: "district" });
    expect(state("bolim=maktab&doira=sinf")).toEqual({ tab: "school", scope: "class" });
    expect(state("bolim=bellashuv&viloyat=1703")).toEqual({ tab: "contest", scope: null });
  });

  it("boshqa tabning doirasi yoki noma'lum qiymat — tabning birinchi doirasi", () => {
    expect(state("bolim=maktab&doira=tuman")).toEqual({ tab: "school", scope: "school" });
    expect(state("bolim=x&doira=sinf")).toEqual({ tab: "global", scope: "country" });
  });
});

describe("ratingQuery", () => {
  it("davr saqlanadi, bellashuv bosqichlari tashlanadi", () => {
    expect(query("davr=all&bolim=bellashuv&viloyat=1703", { tab: "school", scope: "class" })).toBe(
      "davr=all&bolim=maktab&doira=sinf",
    );
    expect(query("davr=all&doira=tuman", { tab: "global", scope: "country" })).toBe("davr=all");
  });

  it("bellashuvga o'tishda doira tushib qoladi", () => {
    expect(query("doira=tuman&davr=all", { tab: "contest", scope: null })).toBe(
      "davr=all&bolim=bellashuv",
    );
  });
});
