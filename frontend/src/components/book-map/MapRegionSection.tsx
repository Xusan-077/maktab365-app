"use client";

import { memo, useLayoutEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import type { MapRegion, MapTopic, TopicStatus } from "@/lib/book-map/map";
import type { BookMapItem } from "@/lib/pdf-books/api";
import type { SubjectGroup } from "@/lib/pdf/grade-groups";
import type { BookRef } from "@/lib/utils/routes";
import { TopicNode } from "./TopicNode";
import "./book-map.css";

/** Qator balandligi (px): eng baland karta (~232) + yo'lakcha ko'rinadigan oraliq. */
const ROW = 280;
/** Ilon izi: ustun markazidan chetlanish (±9%) — fon rasmining o'rtadagi bo'sh yo'lagida qoladi. */
const SWING = [0, 0.7, 1, 0.7, 0, -0.7, -1, -0.7];
const xPercent = (number: number) => 50 + 9 * SWING[(number - 1) % SWING.length];

/** Yo'l bo'laklari: kartadan kartaga silliq egri chiziq. */
function trailSegments(numbers: number[]): string[] {
  return numbers.slice(1).map((n, i) => {
    const [px, py] = [xPercent(numbers[i]), i * ROW + ROW / 2];
    const [x, y] = [xPercent(n), py + ROW];
    const mid = (py + y) / 2;
    return `M${px} ${py}C${px} ${mid} ${x} ${mid} ${x} ${y}`;
  });
}

/**
 * Faqat ekrandagi kartalar jonlanadi: birinchi kirishda paydo bo'ladi (`data-hidden` olinadi),
 * «Keyingi» halqasi esa faqat ekranda turganda (`data-inview`) aylanadi. Kam harakat tanlangan
 * yoki IntersectionObserver yo'q bo'lsa hech narsa yashirilmaydi.
 */
function useRevealOnView(list: React.RefObject<HTMLOListElement | null>) {
  useLayoutEffect(() => {
    const items = list.current?.querySelectorAll<HTMLElement>(":scope > li");
    if (!items?.length || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          const item = target as HTMLElement;
          if (isIntersecting) {
            delete item.dataset.hidden;
            item.dataset.inview = "";
          } else {
            delete item.dataset.inview;
          }
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    for (const item of items) {
      item.dataset.hidden = "";
      observer.observe(item);
    }
    return () => observer.disconnect();
  }, [list]);
}

export interface MapRegionSectionProps {
  region: MapRegion;
  book: BookRef;
  group: SubjectGroup;
  extras: ReadonlyMap<string, BookMapItem>;
  statuses: ReadonlyMap<string, TopicStatus>;
  scores: ReadonlyMap<string, number>;
  nextId: string | null;
  onPlay: (topic: MapTopic) => void;
}

/** Bob hududi: sarlavha va progress, ichida mavzular yo'li (o'tilgan qismi to'liq chiziq). */
export const MapRegionSection = memo(function MapRegionSection({
  region,
  book,
  group,
  extras,
  statuses,
  scores,
  nextId,
  onPlay,
}: MapRegionSectionProps) {
  const t = useTranslations("studentMap");
  const list = useRef<HTMLOListElement>(null);
  useRevealOnView(list);
  const height = region.topics.length * ROW;
  const segments = trailSegments(region.topics.map((topic) => topic.number));
  const statusOf = (topic: MapTopic) => statuses.get(topic.id) ?? "new";
  const covered = region.topics.filter((topic) => statusOf(topic) !== "new").length;
  const percent = Math.round((covered / region.topics.length) * 100);

  return (
    <section
      aria-label={region.title ?? undefined}
      className="[content-visibility:auto]"
      style={{ containIntrinsicSize: `auto ${height + (region.title ? 96 : 0)}px` }}
    >
      {region.title && (
        <header className="map-banner relative z-[2] mx-auto flex w-[min(34rem,calc(100%-2rem))] flex-wrap items-center justify-between gap-x-5 gap-y-2 rounded-2xl px-5 py-3.5">
          <h2 className="min-w-0 basis-full text-base font-semibold break-words sm:flex-1 sm:basis-auto">
            {region.title}
          </h2>
          <span className="flex items-center gap-2.5">
            <span className="text-sm font-medium tabular-nums opacity-80">
              {t("count", { done: covered, total: region.topics.length })}
            </span>
            <span aria-hidden className="map-banner-track h-1.5 w-20 overflow-hidden rounded-full">
              <span
                className="map-banner-fill block h-full rounded-full"
                style={{ width: `${percent}%` }}
              />
            </span>
          </span>
        </header>
      )}
      <div className="map-field" style={{ height }}>
        <svg
          viewBox={`0 0 100 ${height}`}
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 z-[1] size-full"
          aria-hidden
        >
          {segments.map((d, i) => {
            const walked = statusOf(region.topics[i]) !== "new";
            return (
              <path
                key={i}
                d={d}
                pathLength={walked ? 1 : undefined}
                fill="none"
                data-state={walked ? "walked" : undefined}
                className="map-trail"
                strokeWidth={walked ? 6 : 7}
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
        </svg>
        <ol ref={list} className="relative z-[1]">
          {region.topics.map((topic) => (
            <li key={topic.id} className="map-stop relative" style={{ height: ROW }}>
              {/* Tor ekranda karta chetdan chiqmasin: markaz chegaralanadi, yo'l uchi karta ostida qoladi. */}
              <div
                className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
                style={{
                  left: `clamp(7.25rem, ${xPercent(topic.number)}%, calc(100% - 7.25rem))`,
                }}
              >
                <TopicNode
                  topic={topic}
                  book={book}
                  group={group}
                  extra={extras.get(topic.id)}
                  status={statusOf(topic)}
                  score={scores.get(topic.id)}
                  next={topic.id === nextId}
                  onPlay={onPlay}
                />
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
});
