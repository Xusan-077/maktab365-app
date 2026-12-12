"use client";

import { memo } from "react";
import { useTranslations } from "next-intl";
import type { MapRegion, MapTopic } from "@/lib/book-map/map";
import type { BookMapItem } from "@/lib/pdf-books/api";
import type { SubjectGroup } from "@/lib/pdf/grade-groups";
import { TopicNode } from "./TopicNode";

/** Qator balandligi (px): karta (176) + yo'lakcha ko'rinadigan oraliq. */
const ROW = 224;
/** Ilon izi: ustun markazidan chetlanish (±22%). */
const SWING = [0, 0.7, 1, 0.7, 0, -0.7, -1, -0.7];
const xPercent = (number: number) => 50 + 22 * SWING[(number - 1) % SWING.length];

/** Yo'l bo'laklari: kartadan kartaga silliq egri chiziq. */
function trailSegments(numbers: number[]): string[] {
  return numbers.slice(1).map((n, i) => {
    const [px, py] = [xPercent(numbers[i]), i * ROW + ROW / 2];
    const [x, y] = [xPercent(n), py + ROW];
    const mid = (py + y) / 2;
    return `M${px} ${py}C${px} ${mid} ${x} ${mid} ${x} ${y}`;
  });
}

export interface MapRegionSectionProps {
  region: MapRegion;
  group: SubjectGroup;
  extras: ReadonlyMap<string, BookMapItem>;
  done: ReadonlySet<string>;
  currentId: string | null;
  onOpen: (topic: MapTopic, anchor: HTMLElement) => void;
}

/** Bob kartasi: sarlavha va progress, ichida mavzular yo'li (o'tilgan qismi to'liq chiziq). */
export const MapRegionSection = memo(function MapRegionSection({
  region,
  group,
  extras,
  done,
  currentId,
  onOpen,
}: MapRegionSectionProps) {
  const t = useTranslations("bookMap");
  const height = region.topics.length * ROW;
  const segments = trailSegments(region.topics.map((topic) => topic.number));
  const chapterDone = region.topics.filter((topic) => done.has(topic.id)).length;
  const percent = Math.round((chapterDone / region.topics.length) * 100);

  return (
    <section
      aria-label={region.title ?? undefined}
      className="border-ds-line bg-ds-surface overflow-hidden rounded-3xl border [content-visibility:auto]"
      style={{ containIntrinsicSize: `auto ${height + (region.title ? 88 : 0)}px` }}
    >
      {region.title && (
        <header className="border-ds-line flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b px-5 py-4 sm:px-6">
          <h2 className="text-ds-ink min-w-0 flex-1 text-lg font-medium break-words">
            {region.title}
          </h2>
          <span className="flex items-center gap-2.5">
            <span className="text-ds-ink-2 text-sm font-medium tabular-nums">
              {t("count", { done: chapterDone, total: region.topics.length })}
            </span>
            <span aria-hidden className="bg-ds-line h-1.5 w-24 overflow-hidden rounded-full">
              <span
                className="bg-ds-ok block h-full rounded-full"
                style={{ width: `${percent}%` }}
              />
            </span>
          </span>
        </header>
      )}
      <div className="bg-ds-canvas/40 relative" style={{ height }}>
        <svg
          viewBox={`0 0 100 ${height}`}
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 size-full"
          aria-hidden
        >
          {segments.map((d, i) => {
            const walked = done.has(region.topics[i].id);
            return (
              <path
                key={i}
                d={d}
                fill="none"
                stroke={walked ? "var(--color-ds-accent)" : "var(--color-ds-line-2)"}
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={walked ? undefined : "2 8"}
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
        </svg>
        <ol>
          {region.topics.map((topic) => (
            <li key={topic.id} className="relative" style={{ height: ROW }}>
              <div
                className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${xPercent(topic.number)}%` }}
              >
                <TopicNode
                  topic={topic}
                  group={group}
                  image={extras.get(topic.id)?.image ?? null}
                  done={done.has(topic.id)}
                  current={topic.id === currentId}
                  onOpen={onOpen}
                />
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
});
