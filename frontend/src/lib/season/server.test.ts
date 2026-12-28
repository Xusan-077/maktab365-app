import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));

import { getSiteSeason } from "./server";

const respond = (body: unknown, status = 200) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json(body, { status })),
  );

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("getSiteSeason", () => {
  it("backend hisoblagan mavsum va effekt sozlamasi", async () => {
    respond({ season: "auto", current_season: "summer", effects_enabled: false });
    expect(await getSiteSeason()).toEqual({ season: "summer", effects: false, holiday: null });
  });

  it("API ishlamasa — oyga qarab", async () => {
    vi.useFakeTimers({ now: new Date("2026-10-10T00:00:00Z"), toFake: ["Date"] });
    respond({ code: "server_error", message: "x" }, 500);
    expect(await getSiteSeason()).toEqual({ season: "autumn", effects: true, holiday: null });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
    expect(await getSiteSeason()).toEqual({ season: "autumn", effects: true, holiday: null });
  });
});
