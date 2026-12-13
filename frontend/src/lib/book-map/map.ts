/**
 * Kitob xaritasi (sof funksiyalar): mundarijadan hududlar va mavzu kartalari, har mavzuning bet
 * oralig'i, o'qilgan betlardan "tugatilgan" va "joriy mavzu".
 */

import type { TocChapter } from "@/lib/pdf/toc";

/** Bobsiz (tekis) mundarija shu o'lchamdagi bo'laklarga bo'linadi: uzoqdagilari chizilmaydi. */
export const REGION_CHUNK = 8;

export interface MapTopic {
  id: string;
  title: string;
  number: number;
  startPage: number;
  endPage: number;
  hasSlides: boolean;
}

export interface MapRegion {
  id: string;
  /** Bob nomi; bobsiz bo'lakda `null`. */
  title: string | null;
  topics: MapTopic[];
}

interface Node {
  id: string;
  title: string;
  page: number;
  slides?: unknown;
}

function chunk<T>(items: T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, i) =>
    items.slice(i * size, (i + 1) * size),
  );
}

/** Ketma-ket bobsiz qatorlar bir bo'lakka, har bob (bolali qator) alohida hududga. */
function rawRegions(chapters: readonly TocChapter[]) {
  const regions: { id: string; title: string | null; nodes: Node[] }[] = [];
  let loose: Node[] = [];
  const flush = () => {
    for (const nodes of chunk(loose, REGION_CHUNK)) {
      regions.push({ id: nodes[0].id, title: null, nodes });
    }
    loose = [];
  };
  for (const chapter of chapters) {
    const children = chapter.children ?? [];
    if (children.length === 0) {
      loose.push(chapter);
    } else {
      flush();
      regions.push({ id: chapter.id, title: chapter.title, nodes: children });
    }
  }
  flush();
  return regions;
}

export function buildMap(chapters: readonly TocChapter[], pageCount: number): MapRegion[] {
  const regions = rawRegions(chapters);
  const starts = regions.flatMap((region) => region.nodes.map((node) => node.page));
  let number = 0;
  return regions.map((region) => ({
    id: region.id,
    title: region.title,
    topics: region.nodes.map((node) => {
      const next = starts[number + 1] ?? pageCount + 1;
      number += 1;
      return {
        id: node.id,
        title: node.title,
        number,
        startPage: node.page,
        endPage: Math.max(node.page, Math.min(next - 1, pageCount)),
        hasSlides: Boolean(node.slides),
      };
    }),
  }));
}

export const allTopics = (regions: readonly MapRegion[]) => regions.flatMap((r) => r.topics);

/**
 * Hozir ekrandagi betlar bilan yangi tugatilgan mavzular: oxirgi beti ekranda va mavzuning
 * **hamma** beti o'qilgan. Oxirgi betga to'g'ridan-to'g'ri sakrash hisoblanmaydi.
 */
export function newlyCompleted(
  topics: readonly MapTopic[],
  seen: ReadonlySet<number>,
  visible: readonly number[],
): string[] {
  return topics
    .filter((topic) => {
      if (!visible.includes(topic.endPage)) return false;
      for (let page = topic.startPage; page <= topic.endPage; page += 1) {
        if (!seen.has(page)) return false;
      }
      return true;
    })
    .map((topic) => topic.id);
}

/** Oxirgi o'qilgan bet turgan tugatilmagan mavzu; aks holda birinchi tugatilmagani. */
export function currentTopicId(
  topics: readonly MapTopic[],
  done: ReadonlySet<string>,
  lastPage: number | null,
): string | null {
  const open = topics.filter((topic) => !done.has(topic.id));
  const reading =
    lastPage === null
      ? undefined
      : open.findLast((t) => t.startPage <= lastPage && lastPage <= t.endPage);
  return (reading ?? open[0])?.id ?? null;
}

/** Test shu foizdan boshlab "o'tilgan" hisoblanadi. */
export const PASS_SCORE = 70;

export type TopicStatus = "new" | "read" | "passed";

export function topicStatus(
  id: string,
  read: ReadonlySet<string>,
  scores: ReadonlyMap<string, number>,
): TopicStatus {
  if ((scores.get(id) ?? 0) >= PASS_SCORE) return "passed";
  return read.has(id) ? "read" : "new";
}

/** O'qilgan yoki testdan o'tgan mavzular — tavsiya va kitob foizi uchun "o'tilgan". */
export function coveredTopics(
  topics: readonly MapTopic[],
  read: ReadonlySet<string>,
  scores: ReadonlyMap<string, number>,
): Set<string> {
  return new Set(topics.filter((t) => topicStatus(t.id, read, scores) !== "new").map((t) => t.id));
}

/** Kitob bo'yicha umumiy foiz: o'tilgan mavzular ulushi. */
export const bookPercent = (total: number, covered: number) =>
  total === 0 ? 0 : Math.round((covered / total) * 100);
