import { ApiError } from "./types";

/**
 * `"use cache"` funksiyasining natijasi. Kesh ichida xato **otilmaydi**: otilgan xato kesh
 * chegarasidan o'tib, chaqiruvchi uni `try/catch` bilan ushlasa ham butun render'ni yiqitadi
 * (Next 16, backend o'chganda bosh sahifa `settled()` ga qaramay 500 berardi). Shuning uchun
 * xato oddiy obyekt sifatida (qisqa muddatga) keshlanadi va `unwrapResult` uni tashqarida qayta otadi.
 */
export type CachedResult<T> =
  | { ok: true; value: T }
  | { ok: false; status: number; code: string; message: string; requestId?: string };

export interface CaptureHooks {
  /** Kesh ichida: muvaffaqiyatli natija uchun oddiy `cacheLife`/`cacheTag`. */
  onSuccess: () => void;
  /** Kesh ichida: xato natijasi uchun qisqa `cacheLife` (backend tiklanishi bilan yangilansin). */
  onFailure: () => void;
}

export async function captureResult<T>(
  load: () => Promise<T>,
  hooks: CaptureHooks,
): Promise<CachedResult<T>> {
  try {
    const value = await load();
    hooks.onSuccess();
    return { ok: true, value };
  } catch (error) {
    hooks.onFailure();
    if (error instanceof ApiError) {
      return {
        ok: false,
        status: error.status,
        code: error.code,
        message: error.message,
        ...(error.requestId ? { requestId: error.requestId } : {}),
      };
    }
    return {
      ok: false,
      status: 0,
      code: "unknown",
      message: error instanceof Error ? error.message : String(error),
    };
  }
}

/** Kesh chegarasidan tashqarida: qiymat yoki `ApiError` (chaqiruvchining `catch`/error boundary'si uchun). */
export function unwrapResult<T>(result: CachedResult<T>): T {
  if (result.ok) return result.value;
  throw new ApiError(result.message, result.status, {
    code: result.code,
    requestId: result.requestId,
  });
}
