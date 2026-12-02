import { cacheLife, cacheTag } from "next/cache";
import { captureResult, unwrapResult, type CachedResult } from "@/lib/api/cached-result";
import { ApiError } from "@/lib/api/types";
import {
  BooksApi,
  type Book,
  type BookDetail,
  type BookFilters,
  type BooksPage,
  type BookTypeInfo,
} from "./api";

/**
 * Ochiq sahifalar uchun serverda keshlanadigan o'qishlar (faqat nashr qilingan kitoblar).
 * Kesh `books` tegi bilan, aks holda 5 daqiqada yangilanadi.
 *
 * `"use cache"` funksiyalari xato otmaydi — `CachedResult` qaytaradi (sababi
 * `lib/api/cached-result.ts` da); eksport qilingan funksiyalar uni kesh tashqarisida ochadi.
 */
const HOOKS = {
  onSuccess() {
    cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
    // `pdf-books` — admin yozuvidan keyin BFF shu tegni yangilaydi (`lib/auth/bff.ts`).
    cacheTag("books", "pdf-books");
  },
  /** Backend xatosi 5 soniyadan ortiq keshda turmaydi. */
  onFailure() {
    cacheLife({ stale: 0, revalidate: 1, expire: 5 });
  },
};

async function detailOrNull(load: () => Promise<BookDetail>): Promise<BookDetail | null> {
  try {
    return await load();
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

async function cachedBooksPage(filters: BookFilters): Promise<CachedResult<BooksPage>> {
  "use cache";
  return captureResult(() => new BooksApi().list(filters), HOOKS);
}

export async function getBooksPage(filters: BookFilters): Promise<BooksPage> {
  return unwrapResult(await cachedBooksPage(filters));
}

async function cachedBook(id: string): Promise<CachedResult<BookDetail | null>> {
  "use cache";
  return captureResult(() => detailOrNull(() => new BooksApi().book(id)), HOOKS);
}

/** Kitob id bo'yicha; yo'q yoki ko'rinmasa `null`. */
export async function getBook(id: string): Promise<BookDetail | null> {
  return unwrapResult(await cachedBook(id));
}

async function cachedBookBySlug(slug: string): Promise<CachedResult<BookDetail | null>> {
  "use cache";
  return captureResult(() => detailOrNull(() => new BooksApi().bookBySlug(slug)), HOOKS);
}

/** Kitob slug bo'yicha; yo'q yoki ko'rinmasa `null`. */
export async function getBookBySlug(slug: string): Promise<BookDetail | null> {
  return unwrapResult(await cachedBookBySlug(slug));
}

async function cachedBookTypes(): Promise<CachedResult<BookTypeInfo[]>> {
  "use cache";
  return captureResult(() => new BooksApi().types(), HOOKS);
}

/** Faol turlar (kitob soni bilan); xatoda bo'sh ro'yxat (tablar yo'qoladi, sahifa ishlaydi). */
export async function getBookTypes(): Promise<BookTypeInfo[]> {
  const result = await cachedBookTypes();
  return result.ok ? result.value : [];
}

async function cachedAllLibraryBooks(): Promise<CachedResult<Book[]>> {
  "use cache";
  return captureResult(async () => {
    const api = new BooksApi();
    const all: Book[] = [];
    for (let page = 1; page <= SITEMAP_MAX_PAGES; page += 1) {
      const chunk = await api.list({ page, pageSize: SITEMAP_PAGE_SIZE });
      all.push(...chunk.results);
      if (all.length >= chunk.count) break;
    }
    return all;
  }, HOOKS);
}

/** Sitemap uchun: barcha nashr qilingan kitoblar (sahifalab; xatoda bo'sh ro'yxat). */
export async function getAllLibraryBooks(): Promise<Book[]> {
  const result = await cachedAllLibraryBooks();
  return result.ok ? result.value : [];
}

const SITEMAP_PAGE_SIZE = 100;
const SITEMAP_MAX_PAGES = 100;
