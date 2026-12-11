import { cacheLife, cacheTag } from "next/cache";
import { PHASE_PRODUCTION_BUILD } from "next/constants";
import { captureResult, unwrapResult, type CachedResult } from "@/lib/api/cached-result";
import { ApiError } from "@/lib/api/types";
import type { PresentationCard } from "./catalog";
import { PresentationCatalogApi } from "./catalog-api";

/** `lib/pdf-books/server.ts` bilan bir xil: kesh ichida xato otilmaydi (`CachedResult`). */
const HOOKS = {
  onSuccess() {
    cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
    cacheTag("presentations");
  },
  onFailure() {
    cacheLife({ stale: 0, revalidate: 1, expire: 5 });
  },
};

async function cachedFeatured(count: number): Promise<CachedResult<PresentationCard[]>> {
  "use cache";
  return captureResult(async () => {
    try {
      return (await new PresentationCatalogApi().list({}, 1, count)).results;
    } catch (error) {
      // Build paytida backend yo'q — bo'sh (bo'lim yashirinadi, keyingi qayta tekshiruvda to'ladi).
      const offline =
        error instanceof ApiError &&
        error.status === 0 &&
        process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD;
      if (offline) return [];
      throw error;
    }
  }, HOOKS);
}

/** Taqdimotlar bo'limi menyu va bosh sahifada shundan ko'p bo'lganda ko'rsatiladi. */
export const MIN_FEATURED_PRESENTATIONS = 3;

/**
 * Katalogda kamida bitta taqdimot bormi: sarlavha va footer havolasi uchun (sahifaning o'zi
 * bitta-ikkita taqdimot bilan ham ishlaydi). Backend javob bermasa — `false`.
 */
export async function hasAnyPresentations(): Promise<boolean> {
  try {
    return (await getFeaturedPresentations(1)).length >= 1;
  } catch {
    return false;
  }
}

/**
 * Katalogda kamida `MIN_FEATURED_PRESENTATIONS` ta taqdimot bormi (bitta-ikkita bo'lsa bo'lim va
 * va'da ko'rsatilmaydi). Backend javob bermasa — `false`.
 */
export async function hasFeaturedPresentations(): Promise<boolean> {
  try {
    const items = await getFeaturedPresentations(MIN_FEATURED_PRESENTATIONS);
    return items.length >= MIN_FEATURED_PRESENTATIONS;
  } catch {
    return false;
  }
}

/** Bosh sahifa: katalogning birinchi taqdimotlari (sinf → fan → darslik tartibida). */
export async function getFeaturedPresentations(count: number): Promise<PresentationCard[]> {
  return unwrapResult(await cachedFeatured(count));
}
