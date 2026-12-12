"use client";

import { memo, useState } from "react";
import type { MapRegion, MapTopic } from "@/lib/book-map/map";
import type { BookMapItem } from "@/lib/pdf-books/api";
import type { SubjectGroup } from "@/lib/pdf/grade-groups";
import { cn } from "@/lib/utils/cn";
import { regionAnchor } from "./ChapterRail";
import { Decoration } from "./region-art";
import { TopicNode } from "./TopicNode";

/** Qator balandligi (px): karta (176) + yo'lakcha ko'rinadigan oraliq. */
const ROW = 236;
/** Ilon izi: ustun markazidan chetlanish (±20%). */
const SWING = [0, 0.7, 1, 0.7, 0, -0.7, -1, -0.7];
const xPercent = (number: number) => 50 + 20 * SWING[(number - 1) % SWING.length];

/** Yo'l bo'laklari: kirish, kartadan kartaga, chiqish — har biri silliq egri chiziq. */
function trailSegments(numbers: number[]): string[] {
  const points = [
    [xPercent(numbers[0] - 1 || SWING.length), 0],
    ...numbers.map((n, i) => [xPercent(n), i * ROW + ROW / 2]),
    [xPercent(numbers.at(-1)! + 1), numbers.length * ROW],
  ];
  return points.slice(1).map(([x, y], i) => {
    const [px, py] = points[i];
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

export const MapRegionSection = memo(function MapRegionSection({
  region,
  group,
  extras,
  done,
  currentId,
  onOpen,
}: MapRegionSectionProps) {
  const [poked, setPoked] = useState(false);
  const height = region.topics.length * ROW;
  const segments = trailSegments(region.topics.map((topic) => topic.number));
  // Bo'lak oldidagi mavzu tugatilgan bo'lsa — yo'l bosib o'tilgan.
  const walked = (i: number) => done.has(region.topics[Math.max(i - 1, 0)].id);
  const chapterDone = region.topics.filter((topic) => done.has(topic.id)).length;

  return (
    <section
      id={regionAnchor(region.id)}
      className={cn("map-region relative scroll-mt-44", poked && "map-poke")}
      style={{ containIntrinsicSize: `auto ${height + (region.title ? 120 : 0)}px` }}
      aria-label={region.title ?? undefined}
      // Bezakli javob: klaviaturada kerak emas (kartalar o'zi tugma).
      onClick={(event) => {
        if (!(event.target as HTMLElement).closest("button, a")) setPoked(true);
      }}
      onAnimationEnd={(event) => {
        if (event.animationName === "map-poke") setPoked(false);
      }}
    >
      {region.title && (
        <div className="flex justify-center px-4 pt-10 pb-2">
          <div className="map-sign relative flex max-w-md flex-col items-center gap-1 rounded-[1.25rem] px-6 py-3 text-center">
            <h2 className="text-lg leading-tight font-extrabold text-balance break-words sm:text-xl">
              {region.title}
            </h2>
            <span className="text-xs font-bold tabular-nums opacity-75">
              {chapterDone}/{region.topics.length}
            </span>
          </div>
        </div>
      )}
      <div className="relative mx-auto max-w-2xl" style={{ height }}>
        <svg
          viewBox={`0 0 100 ${height}`}
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 size-full overflow-visible"
          aria-hidden
        >
          {segments.map((d, i) => (
            <g key={i}>
              {/* Tag chiziq: rasmli fonda ham yo'l ko'rinsin. */}
              <path
                d={d}
                fill="none"
                stroke="var(--surface)"
                strokeOpacity="0.85"
                strokeWidth="16"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
              <path
                d={d}
                fill="none"
                stroke={walked(i) ? "var(--success)" : "var(--region)"}
                strokeWidth={walked(i) ? 8 : 7}
                strokeLinecap="round"
                strokeDasharray={walked(i) ? undefined : "0.1 16"}
                vectorEffect="non-scaling-stroke"
              />
            </g>
          ))}
        </svg>
        <ol>
          {region.topics.map((topic, i) => {
            const x = xPercent(topic.number);
            return (
              <li key={topic.id} className="relative" style={{ height: ROW }}>
                {/* Bezak (faqat rasmsiz fonda) karta yo'q tomonda: matnni to'smaydi. */}
                <span
                  aria-hidden
                  className={cn("map-deco absolute top-16", x > 50 ? "left-2" : "right-2")}
                >
                  <span className="map-deco-art block">
                    <Decoration group={group} index={i} />
                  </span>
                </span>
                <div
                  className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
                  style={{ left: `${x}%` }}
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
            );
          })}
        </ol>
      </div>
    </section>
  );
});
