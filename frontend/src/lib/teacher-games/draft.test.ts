import { describe, expect, it } from "vitest";
import { newTeacherGameValues } from "./form";
import {
  clearDraft,
  DRAFT_TTL_MS,
  draftKey,
  isMeaningfulDraft,
  loadDraft,
  saveDraft,
} from "./draft";

const memory = () => {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
};

describe("teacher game draft", () => {
  it("saqlaydi va o'qiydi; kalit foydalanuvchi va o'yinga bog'liq", () => {
    const store = memory();
    const values = { ...newTeacherGameValues(), title: "Tarix" };
    const key = draftKey("u1", undefined);
    expect(saveDraft(key, values, 1000, store)).toBe(true);
    expect(loadDraft(key, 2000, store)?.title).toBe("Tarix");
    expect(loadDraft(draftKey("u2"), 2000, store)).toBeNull();
    expect(loadDraft(draftKey("u1", "g1"), 2000, store)).toBeNull();
  });

  it("muddati o'tgan yoki buzuq qoralama o'chiriladi", () => {
    const store = memory();
    const key = draftKey("u1");
    saveDraft(key, newTeacherGameValues(), 0, store);
    expect(loadDraft(key, DRAFT_TTL_MS + 1, store)).toBeNull();
    expect(store.getItem(key)).toBeNull();
    store.setItem(key, "{broken");
    expect(loadDraft(key, 1, store)).toBeNull();
  });

  it("clearDraft o'chiradi; bo'sh forma mazmunli qoralama emas", () => {
    const store = memory();
    const key = draftKey("u1");
    saveDraft(key, newTeacherGameValues(), 1, store);
    clearDraft(key, store);
    expect(loadDraft(key, 2, store)).toBeNull();
    const initial = newTeacherGameValues();
    expect(isMeaningfulDraft(initial, initial)).toBe(false);
    expect(isMeaningfulDraft({ ...initial, title: "x" }, initial)).toBe(true);
  });
});
