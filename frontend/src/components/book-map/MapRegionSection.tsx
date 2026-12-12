"use client";

import { memo, useState } from "react";
import type { MapRegion, MapTopic } from "@/lib/book-map/map";
import type { BookMapItem } from "@/lib/pdf-books/api";
import { groupColor } from "@/lib/subject-colors";
import { cn } from "@/lib/utils/cn";
import { Decoration } from "./region-art";
import { TopicNode } from "./TopicNode";

/** Qator balandligi (px): karta (176) + yo'lakcha ko'rinadigan oraliq. */
const ROW = 236;
/** Ilon izi: ustun markazidan chetlanish (±20%). */
const SWING = [0, 0.7, 1, 0.7, 0, -0.7, -1, -0.7];
const xPercent = (number: number) => 50 + 20 * SWING[(number - 1) % SWING.length];

/** Nuqtali yo'l: har kartaning markazidan keyingisiga silliq egri chiziq. */
function trail(numbers: number[]): string {
  const points = [
    [xPercent(numbers[0] - 1 || SWING.length), 0],
    ...numbers.map((n, i) => [xPercent(n), i * ROW + ROW / 2]),
    [xPercent(numbers.at(-1)! + 1), numbers.length * ROW],
  ];
  return points
    .map(([x, y], i) => {
      if (i === 0) return `M${x} ${y}`;
      const [px, py] = points[i - 1];
      const mid = (py + y) / 2;
      return `C${px} ${mid} ${x} ${mid} ${x} ${y}`;
    })
    .join(" ");
}

export interface MapRegionSectionProps {
  region: MapRegion;
  extras: ReadonlyMap<string, BookMapItem>;
  done: ReadonlySet<string>;
  currentId: string | null;
  onOpen: (topic: MapTopic, group: MapRegion["group"], anchor: HTMLElement) => void;
}

export const MapRegionSection = memo(function MapRegionSection({
  region,
  extras,
  done,
  currentId,
  onOpen,
}: MapRegionSectionProps) {
  const [poked, setPoked] = useState(false);
  const color = groupColor(region.group);
  const height = region.topics.length * ROW;
  const numbers = region.topics.map((topic) => topic.number);

  return (
    <section
      className={cn("map-region relative overflow-hidden", color.soft, poked && "map-poke")}
      style={
        {
          "--region": color.vars.color,
          containIntrinsicSize: `auto ${height + (region.title ? 112 : 0)}px`,
        } as React.CSSProperties
      }
      aria-label={region.title ?? undefined}
      // Bezakli javob: klaviaturada kerak emas (kartalar o'zi tugma).
      onClick={(event) => {
        if (!(event.target as HTMLElement).closest("button")) setPoked(true);
      }}
      onAnimationEnd={(event) => {
        if (event.animationName === "map-poke") setPoked(false);
      }}
    >
      {region.title && (
        <div className="bg-[var(--region)] px-4 py-5 text-center">
          <h2 className="text-background mx-auto max-w-xl text-xl font-extrabold text-balance break-words sm:text-2xl">
            {region.title}
          </h2>
        </div>
      )}
      <div className="relative mx-auto max-w-2xl" style={{ height }}>
        <svg
          viewBox={`0 0 100 ${height}`}
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 size-full overflow-visible"
          aria-hidden
        >
          {/* Daryo: har hududni bir marta kesib o'tadi. */}
          <path
            d={`M-200 ${ROW * 0.9}C-120 ${ROW * 0.5} -40 ${ROW * 1.3} 30 ${ROW}S130 ${ROW * 1.4} 190 ${ROW}S260 ${ROW * 0.7} 300 ${ROW}`}
            fill="none"
            stroke="var(--group-exact)"
            strokeOpacity="0.2"
            strokeWidth="26"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={trail(numbers)}
            fill="none"
            stroke="var(--region)"
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray="0.1 20"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <ol>
          {region.topics.map((topic, i) => {
            const x = xPercent(topic.number);
            return (
              <li key={topic.id} className="relative" style={{ height: ROW }}>
                {/* Bezak karta yo'q tomonda: matnni to'smaydi. */}
                <span
                  aria-hidden
                  className={cn("map-deco absolute top-16", x > 50 ? "left-2" : "right-2")}
                >
                  <span className="map-deco-art block">
                    <Decoration group={region.group} index={i} />
                  </span>
                </span>
                {/* Keng ekranda ustundan tashqaridagi landshaft. */}
                <span
                  aria-hidden
                  className={cn(
                    "map-deco absolute hidden lg:block",
                    i % 2 ? "top-6 -left-44" : "top-28 -right-44",
                  )}
                >
                  <span className="map-deco-art block">
                    <Decoration group={region.group} index={i + 2} />
                  </span>
                </span>
                <div
                  className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
                  style={{ left: `${x}%` }}
                >
                  <TopicNode
                    topic={topic}
                    group={region.group}
                    image={extras.get(topic.id)?.image ?? null}
                    done={done.has(topic.id)}
                    current={topic.id === currentId}
                    onOpen={(picked, anchor) => onOpen(picked, region.group, anchor)}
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
