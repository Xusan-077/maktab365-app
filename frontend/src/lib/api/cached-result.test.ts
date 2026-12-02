import { describe, expect, it, vi } from "vitest";
import { captureResult, unwrapResult } from "./cached-result";
import { ApiError } from "./types";

describe("captureResult", () => {
  it("muvaffaqiyat: qiymat va onSuccess (oddiy kesh muddati)", async () => {
    const onSuccess = vi.fn();
    const onFailure = vi.fn();
    const result = await captureResult(async () => [1, 2], { onSuccess, onFailure });
    expect(result).toEqual({ ok: true, value: [1, 2] });
    expect(onSuccess).toHaveBeenCalledOnce();
    expect(onFailure).not.toHaveBeenCalled();
  });

  it("ApiError otilmaydi: oddiy obyektga aylanadi va onFailure (qisqa kesh)", async () => {
    const onSuccess = vi.fn();
    const onFailure = vi.fn();
    const result = await captureResult(
      async () => {
        throw new ApiError("Backend bilan aloqa yo'q", 0, {
          code: "network_error",
          requestId: "r1",
        });
      },
      { onSuccess, onFailure },
    );
    expect(result).toEqual({
      ok: false,
      status: 0,
      code: "network_error",
      message: "Backend bilan aloqa yo'q",
      requestId: "r1",
    });
    expect(onFailure).toHaveBeenCalledOnce();
    expect(onSuccess).not.toHaveBeenCalled();
    // Kesh chegarasidan o'tishi uchun seriyalanadigan bo'lishi kerak
    expect(JSON.parse(JSON.stringify(result))).toEqual(result);
  });

  it("noma'lum xato ham `unknown` kodi bilan qaytadi", async () => {
    const result = await captureResult(
      async () => {
        throw new TypeError("boom");
      },
      { onSuccess: () => {}, onFailure: () => {} },
    );
    expect(result).toMatchObject({ ok: false, status: 0, code: "unknown" });
  });
});

describe("unwrapResult", () => {
  it("qiymatni qaytaradi", () => {
    expect(unwrapResult({ ok: true, value: "x" })).toBe("x");
  });

  it("xatoni kesh chegarasidan tashqarida ApiError sifatida qayta otadi", () => {
    let thrown: unknown;
    try {
      unwrapResult({ ok: false, status: 503, code: "unavailable", message: "m", requestId: "r" });
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(ApiError);
    expect(thrown).toMatchObject({ status: 503, code: "unavailable", requestId: "r" });
  });
});
