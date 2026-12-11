import { describe, expect, it, vi } from "vitest";
import { isChunkLoadError, reloadOnChunkError } from "./chunk-reload";

const memoryStorage = () => {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
  };
};

describe("isChunkLoadError", () => {
  it("bo'lak yuklanmaganini taniydi", () => {
    expect(isChunkLoadError(Object.assign(new Error("x"), { name: "ChunkLoadError" }))).toBe(true);
    expect(isChunkLoadError(new Error("Failed to load chunk /_next/static/chunks/abc.js"))).toBe(
      true,
    );
    expect(isChunkLoadError(new TypeError("Importing a module script failed."))).toBe(true);
    expect(
      isChunkLoadError(new TypeError("Failed to fetch dynamically imported module: /x.js")),
    ).toBe(true);
  });

  it("oddiy xatolarni bo'lak xatosi deb hisoblamaydi", () => {
    expect(isChunkLoadError(new Error("boom"))).toBe(false);
    expect(isChunkLoadError(new TypeError("Failed to fetch"))).toBe(false);
    expect(isChunkLoadError(null)).toBe(false);
    expect(isChunkLoadError("ChunkLoadError")).toBe(false);
  });
});

describe("reloadOnChunkError", () => {
  it("bo'lak xatosida bir marta qayta yuklaydi, 30 soniya ichida takrorlamaydi", () => {
    const storage = memoryStorage();
    const reload = vi.fn();
    const error = Object.assign(new Error("x"), { name: "ChunkLoadError" });
    expect(reloadOnChunkError(error, { storage, reload, now: () => 1_000_000 })).toBe(true);
    expect(reloadOnChunkError(error, { storage, reload, now: () => 1_010_000 })).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(reloadOnChunkError(error, { storage, reload, now: () => 1_040_000 })).toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it("boshqa xatoda hech narsa qilmaydi", () => {
    const reload = vi.fn();
    expect(reloadOnChunkError(new Error("boom"), { storage: memoryStorage(), reload })).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });
});
