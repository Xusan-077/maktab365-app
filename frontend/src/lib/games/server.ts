import { cacheLife, cacheTag } from "next/cache";
import { PHASE_PRODUCTION_BUILD } from "next/constants";
import { captureResult, unwrapResult, type CachedResult } from "@/lib/api/cached-result";
import { ApiError } from "@/lib/api/types";
import { GamesApi, type GameTopic } from "./api";
import type { GameFilters } from "./filters";

/** Backend chegarasi: bir so'rovda shuncha mavzu. */
const SERVER_PAGE_SIZE = 100;

/**
 * Ochiq o'yin mavzusi sahifasi, darslik sahifasidagi o'yinlar bloki va sitemap uchun serverda
 * keshlanadigan o'qishlar (teg `games`, 5 daqiqa). Xato kesh ichida otilmaydi (`CachedResult`).
 */
const HOOKS = {
  onSuccess() {
    cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
    cacheTag("games");
  },
  onFailure() {
    cacheLife({ stale: 0, revalidate: 1, expire: 5 });
  },
};

const offlineAtBuild = (error: unknown) =>
  error instanceof ApiError &&
  error.status === 0 &&
  process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD;

async function cachedTopic(slug: string): Promise<CachedResult<GameTopic | null>> {
  "use cache";
  return captureResult(async () => {
    try {
      return await new GamesApi().topic(slug);
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return null;
      if (offlineAtBuild(error)) return null;
      throw error;
    }
  }, HOOKS);
}

/** O'ynasa bo'ladigan mavzu; yo'q yoki savoli kam bo'lsa `null`. */
export async function getGameTopic(slug: string): Promise<GameTopic | null> {
  return unwrapResult(await cachedTopic(slug));
}

async function cachedTopics(filters: GameFilters): Promise<CachedResult<GameTopic[]>> {
  "use cache";
  return captureResult(async () => {
    const api = new GamesApi();
    const topics: GameTopic[] = [];
    try {
      for (let page = 1; ; page += 1) {
        const chunk = await api.topics(filters, page, SERVER_PAGE_SIZE);
        topics.push(...chunk.results);
        if (!chunk.next || chunk.results.length === 0) return topics;
      }
    } catch (error) {
      if (offlineAtBuild(error)) return [];
      throw error;
    }
  }, HOOKS);
}

/** Filtrga mos hamma o'ynasa bo'ladigan mavzular (sahifalab). Bo'sh filtr — hammasi (sitemap). */
export async function getGameTopics(filters: GameFilters = {}): Promise<GameTopic[]> {
  return unwrapResult(await cachedTopics(filters));
}

/** Darslik mavzulari: sinf va fan bo'yicha olinadi, so'ng shu darslik bo'yicha ajratiladi. */
export async function getTextbookGameTopics(textbook: {
  slug: string;
  grade: number;
  subject: string;
}): Promise<GameTopic[]> {
  const topics = await getGameTopics({ grade: textbook.grade, subject: textbook.subject });
  return topics.filter((topic) => topic.textbook?.slug === textbook.slug);
}

async function cachedStats(): Promise<CachedResult<{ total: number; grades: number[] }>> {
  "use cache";
  return captureResult(async () => {
    try {
      const facets = await new GamesApi().facets({ q: "", grade: undefined, subject: "" });
      return { total: facets.total, grades: facets.grades.map((item) => item.grade) };
    } catch (error) {
      if (offlineAtBuild(error)) return { total: 0, grades: [] };
      throw error;
    }
  }, HOOKS);
}

/** Bosh sahifa: o'ynasa bo'ladigan mavzular soni va ularning sinflari. */
export async function getGameStats() {
  return unwrapResult(await cachedStats());
}
