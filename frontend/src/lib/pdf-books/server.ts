import { cacheLife, cacheTag } from "next/cache";
import { PHASE_PRODUCTION_BUILD } from "next/constants";
import { captureResult, unwrapResult, type CachedResult } from "@/lib/api/cached-result";
import { ApiError } from "@/lib/api/types";
import {
  PdfBooksApi,
  type PdfBook,
  type PdfBookDetail,
  type PdfBookFilters,
  type PdfBookPage,
  type PdfSubject,
} from "./api";

/** Backend chegarasi (`max_page_size`): bir so'rovda shuncha kitob. */
const SERVER_PAGE_SIZE = 100;

/**
 * Ochiq sahifalar (sinf, kitob, sitemap) uchun serverda keshlanadigan o'qishlar. Kesh `pdf-books`
 * tegi bilan (kerak bo'lsa `revalidateTag`), aks holda 5 daqiqada yangilanadi.
 * Faqat nashr qilingan kitoblar (tokensiz so'rov); qoralamalar staff ko'rinishida mijozda ochiladi.
 *
 * `"use cache"` funksiyalari (`cached*`) xato otmaydi — `CachedResult` qaytaradi (sababi
 * `lib/api/cached-result.ts` da); eksport qilingan funksiyalar uni kesh tashqarisida ochadi.
 */
const HOOKS = {
  onSuccess() {
    cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
    cacheTag("pdf-books");
  },
  /** Backend xatosi 5 soniyadan ortiq keshda turmaydi. */
  onFailure() {
    cacheLife({ stale: 0, revalidate: 1, expire: 5 });
  },
};

/**
 * Build paytida backend ishlamasa (tarmoq xatosi, `status: 0`): namunaviy yo'l (`generateStaticParams`)
 * "kitob yo'q" sifatida quriladi va build yiqilmaydi. Runtime'da xato avvalgidek otiladi.
 */
const offlineAtBuild = (error: unknown) =>
  error instanceof ApiError &&
  error.status === 0 &&
  process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD;

/** Build paytida backend yo'q bo'lsa — bo'sh ro'yxat (sahifa keyingi qayta tekshiruvda to'ladi). */
async function listOrEmptyAtBuild(load: () => Promise<PdfBookPage>): Promise<PdfBook[]> {
  try {
    return (await load()).results;
  } catch (error) {
    if (offlineAtBuild(error)) return [];
    throw error;
  }
}

/** 404 → `null` (kitob yo'q yoki ko'rinmaydi); build paytida backend yo'q bo'lsa ham `null`. */
async function detailOrNull(load: () => Promise<PdfBookDetail>): Promise<PdfBookDetail | null> {
  try {
    return await load();
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    if (offlineAtBuild(error)) return null;
    throw error;
  }
}

async function cachedGradeBooks(grade: number): Promise<CachedResult<PdfBook[]>> {
  "use cache";
  return captureResult(
    () => listOrEmptyAtBuild(() => new PdfBooksApi().list({ grade, pageSize: SERVER_PAGE_SIZE })),
    HOOKS,
  );
}

/** Sinfning hamma kitoblari (`list` natijasi bir so'rovda; sinfda 100 tadan ko'p bo'lmaydi). */
export async function getGradeBooks(grade: number): Promise<PdfBook[]> {
  return unwrapResult(await cachedGradeBooks(grade));
}

async function cachedSubjectBooks(subject: string): Promise<CachedResult<PdfBook[]>> {
  "use cache";
  return captureResult(
    () => listOrEmptyAtBuild(() => new PdfBooksApi().list({ subject, pageSize: SERVER_PAGE_SIZE })),
    HOOKS,
  );
}

/** Fanning hamma sinflardagi kitoblari ("Algebra boshqa sinflarda"). */
export async function getSubjectBooks(subject: string): Promise<PdfBook[]> {
  return unwrapResult(await cachedSubjectBooks(subject));
}

async function cachedLatestBooks(count: number): Promise<CachedResult<PdfBook[]>> {
  "use cache";
  return captureResult(
    () => listOrEmptyAtBuild(() => new PdfBooksApi().list({ ordering: "newest", pageSize: count })),
    HOOKS,
  );
}

/** Eng so'nggi qo'shilgan nashr qilingan kitoblar (kirish sahifasi kollaji). */
export async function getLatestBooks(count: number): Promise<PdfBook[]> {
  return unwrapResult(await cachedLatestBooks(count));
}

async function cachedBookBySlug(slug: string): Promise<CachedResult<PdfBookDetail | null>> {
  "use cache";
  return captureResult(() => detailOrNull(() => new PdfBooksApi().bookBySlug(slug)), HOOKS);
}

/** Kitob slug bo'yicha; yo'q yoki ko'rinmasa `null`. */
export async function getBookBySlug(slug: string): Promise<PdfBookDetail | null> {
  return unwrapResult(await cachedBookBySlug(slug));
}

async function cachedBookById(id: string): Promise<CachedResult<PdfBookDetail | null>> {
  "use cache";
  return captureResult(() => detailOrNull(() => new PdfBooksApi().book(id)), HOOKS);
}

/** Kitob id bo'yicha (eski `/darsliklar/<uuid>` havolalarini yo'naltirish uchun). */
export async function getBookById(id: string): Promise<PdfBookDetail | null> {
  return unwrapResult(await cachedBookById(id));
}

async function cachedAllBooks(): Promise<CachedResult<PdfBook[]>> {
  "use cache";
  return captureResult(async () => {
    const api = new PdfBooksApi();
    const books: PdfBook[] = [];
    try {
      for (let page = 1; ; page += 1) {
        const chunk = await api.list({ page, pageSize: SERVER_PAGE_SIZE });
        books.push(...chunk.results);
        if (books.length >= chunk.count || chunk.results.length === 0) return books;
      }
    } catch (error) {
      if (offlineAtBuild(error)) return [];
      throw error;
    }
  }, HOOKS);
}

/** Hamma nashr qilingan kitoblar (sitemap): sahifalab olinadi. */
export async function getAllBooks(): Promise<PdfBook[]> {
  return unwrapResult(await cachedAllBooks());
}

async function cachedSubjects(): Promise<CachedResult<PdfSubject[]>> {
  "use cache";
  return captureResult(async () => {
    try {
      return await new PdfBooksApi().subjects();
    } catch (error) {
      if (offlineAtBuild(error)) return [];
      throw error;
    }
  }, HOOKS);
}

/** PDF darsligi bor fanlar (bosh sahifa: sinf va yo'nalish bo'yicha fanlar soni). */
export async function getSubjects(): Promise<PdfSubject[]> {
  return unwrapResult(await cachedSubjects());
}

async function cachedCatalogPage(filters: PdfBookFilters): Promise<CachedResult<PdfBookPage>> {
  "use cache";
  return captureResult(() => new PdfBooksApi().list(filters), HOOKS);
}

/** Katalog sahifasi (`/darsliklar`): filtrlar URL'dan, natija har filtr kombinatsiyasi uchun alohida keshlanadi. */
export async function getCatalogPage(filters: PdfBookFilters): Promise<PdfBookPage> {
  return unwrapResult(await cachedCatalogPage(filters));
}
