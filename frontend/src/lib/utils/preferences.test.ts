// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  PREFERENCES_INIT_SCRIPT,
  PREFERENCES_STORAGE_KEY,
  PREFERENCES_VERSION,
} from "./preferences";

/** Inline skriptni berilgan saqlangan qiymat bilan ishga tushirib, `<html>` atributlarini qaytaradi. */
function runInit(stored: unknown, prefersDark = true) {
  localStorage.clear();
  if (stored !== undefined) localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(stored));
  vi.stubGlobal("matchMedia", () => ({ matches: prefersDark }));
  new Function(PREFERENCES_INIT_SCRIPT)();
  const { theme, themePref, textSize } = document.documentElement.dataset;
  return { theme, themePref, textSize };
}

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("PREFERENCES_INIT_SCRIPT", () => {
  it("saqlangan qiymat yo'q — yorug' mavzu (tizim qorong'i bo'lsa ham)", () => {
    expect(runInit(undefined)).toEqual({ theme: "light", themePref: "light", textSize: "m" });
  });

  it("eski (v0) `system` — yorug'", () => {
    expect(runInit({ state: { theme: "system", textSize: "l" }, version: 0 })).toEqual({
      theme: "light",
      themePref: "light",
      textSize: "l",
    });
  });

  it("joriy versiyada tanlangan `system` va `dark` saqlanadi", () => {
    const version = PREFERENCES_VERSION;
    expect(runInit({ state: { theme: "system" }, version }).theme).toBe("dark");
    expect(runInit({ state: { theme: "system" }, version }, false).theme).toBe("light");
    expect(runInit({ state: { theme: "dark" }, version: 0 }).theme).toBe("dark");
  });
});

describe("usePreferencesStore", () => {
  it("standart mavzu — light; v0 dagi `system` light ga ko'chadi", async () => {
    localStorage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify({ state: { theme: "system", textSize: "s" }, version: 0 }),
    );
    const { usePreferencesStore } = await import("@/stores/preferences.store");
    expect(usePreferencesStore.getState().theme).toBe("light");
    await usePreferencesStore.persist.rehydrate();
    expect(usePreferencesStore.getState()).toMatchObject({ theme: "light", textSize: "s" });
  });
});
