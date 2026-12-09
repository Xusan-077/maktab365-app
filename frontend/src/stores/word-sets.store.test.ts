// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { markSetsPlayed, useWordSetsStore, WORD_SETS_STORAGE_KEY } from "./word-sets.store";

describe("o'ynalgan to'plamlar", () => {
  beforeEach(() => {
    useWordSetsStore.setState({ played: {} });
    localStorage.clear();
  });

  it("til va daraja bo'yicha alohida, takrorsiz; saqlanganining ustidan yozmaydi", async () => {
    localStorage.setItem(
      WORD_SETS_STORAGE_KEY,
      JSON.stringify({ state: { played: { "en:A1": [1] } }, version: 0 }),
    );
    await markSetsPlayed("en", "A1", [2, 1]);
    await markSetsPlayed("ru", "A1", [3]);
    expect(useWordSetsStore.getState().played).toEqual({ "en:A1": [1, 2], "ru:A1": [3] });
    useWordSetsStore.getState().clear("en", "A1");
    expect(useWordSetsStore.getState().played).toEqual({ "en:A1": [], "ru:A1": [3] });
  });
});
