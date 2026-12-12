"use client";

import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { GameStartModal } from "@/components/games/GameStartModal";
import { ChapterMastery } from "@/components/pdf/book/contents/ChapterMastery";
import { ContentsResumeCard } from "@/components/pdf/book/contents/ContentsResumeCard";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/site/Breadcrumbs";
import { useBookPosition } from "@/hooks/useBookPosition";
import { useTopicProgress } from "@/hooks/useTopicProgress";
import { allTopics, buildMap, currentTopicId, type MapTopic } from "@/lib/book-map/map";
import type { GameTopic } from "@/lib/games/api";
import { pdfQueries } from "@/lib/pdf-books/queries";
import type { BookContents } from "@/lib/pdf/book-contents";
import type { TocChapter } from "@/lib/pdf/toc";
import { groupColor, toSubjectGroup } from "@/lib/subject-colors";
import type { BookRef } from "@/lib/utils/routes";
import { MapRegionSection } from "./MapRegionSection";
import { TopicMenu, type TopicMenuState } from "./TopicMenu";
import { ViewSwitch } from "./ViewSwitch";

export interface BookMapViewProps {
  book: BookRef & { id: string; title: string; subjectGroup: string; pageCount: number };
  chapters: TocChapter[];
  /** Kitob sahifasidagi o'ng ustun kartalari uchun (o'sha komponentlar). */
  contents: BookContents;
  breadcrumbs: BreadcrumbItem[];
}

export function BookMapView({ book, chapters, contents, breadcrumbs }: BookMapViewProps) {
  const t = useTranslations("bookMap");
  const group = toSubjectGroup(book.subjectGroup) ?? "exact";
  const bookRef = { grade: book.grade, slug: book.slug };
  const regions = useMemo(() => buildMap(chapters, book.pageCount), [chapters, book.pageCount]);
  const topics = useMemo(() => allTopics(regions), [regions]);
  const map = useQuery(pdfQueries.bookMap(book.id));
  const extras = useMemo(
    () => new Map((map.data ?? []).map((item) => [item.chapter_id, item])),
    [map.data],
  );
  const { done, ready } = useTopicProgress(book.id);
  const position = useBookPosition(book.id);
  const currentId = ready && position.ready ? currentTopicId(topics, done, position.page) : null;
  const doneCount = topics.filter((topic) => done.has(topic.id)).length;

  const [menu, setMenu] = useState<TopicMenuState | null>(null);
  const [playing, setPlaying] = useState<GameTopic | null>(null);
  const openMenu = useCallback(
    (topic: MapTopic, anchor: HTMLElement) => setMenu({ topic, anchor }),
    [setMenu],
  );

  return (
    <div
      className="font-ui"
      style={{ "--region": groupColor(group).vars.color } as React.CSSProperties}
    >
      <div className="flex justify-center px-4 pt-6">
        <ViewSwitch book={bookRef} active="map" />
      </div>

      <div className="max-w-site mx-auto flex w-full flex-col gap-10 px-4 pt-8 pb-16 sm:px-8 lg:pb-24">
        <header className="border-border flex flex-col gap-5 border-b pb-10">
          <Breadcrumbs items={breadcrumbs} />
          <div className="flex flex-col gap-2">
            <h1 className="text-3xl leading-[1.1] font-light tracking-[-0.03em] text-balance sm:text-4xl">
              {book.title}
            </h1>
            <p className="text-muted max-w-prose text-base">
              {t("subtitle", { topics: topics.length })}
            </p>
          </div>
          <div className="flex max-w-md items-center gap-3">
            <div
              role="progressbar"
              aria-label={t("progress")}
              aria-valuemin={0}
              aria-valuemax={topics.length}
              aria-valuenow={doneCount}
              className="bg-ds-line h-2 flex-1 overflow-hidden rounded-full"
            >
              <div
                className="bg-ds-ok h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none"
                style={{ width: `${topics.length ? (doneCount / topics.length) * 100 : 0}%` }}
              />
            </div>
            <span
              className="text-ds-ink-2 text-sm font-medium tabular-nums"
              data-testid="map-progress"
            >
              {t("count", { done: doneCount, total: topics.length })}
            </span>
          </div>
        </header>

        {/* ≥1024px: ikki ustun (xarita + 368px o'ng ustun) — kitob sahifasi bilan bir xil. */}
        <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_368px] lg:gap-8">
          <div className="flex min-w-0 flex-col gap-6">
            <ContentsResumeCard
              bookId={book.id}
              book={bookRef}
              contents={contents}
              className="lg:hidden"
            />
            {regions.map((region) => (
              <MapRegionSection
                key={region.id}
                region={region}
                group={group}
                extras={extras}
                done={done}
                currentId={currentId}
                onOpen={openMenu}
              />
            ))}
          </div>
          <aside className="flex min-w-0 flex-col gap-6 self-start lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto">
            <ContentsResumeCard
              bookId={book.id}
              book={bookRef}
              contents={contents}
              className="hidden lg:flex"
            />
            <ChapterMastery bookId={book.id} contents={contents} />
          </aside>
        </div>
      </div>

      {menu && (
        <TopicMenu
          key={menu.topic.id}
          state={menu}
          book={bookRef}
          extra={extras.get(menu.topic.id)}
          onClose={() => setMenu(null)}
          onPlay={(topic) => {
            setMenu(null);
            setPlaying(topic);
          }}
        />
      )}
      {playing && <GameStartModal topic={playing} onClose={() => setPlaying(null)} />}
    </div>
  );
}
