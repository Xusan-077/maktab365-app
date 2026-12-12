"use client";

import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { GameStartModal } from "@/components/games/GameStartModal";
import { useBookPosition } from "@/hooks/useBookPosition";
import { useTopicProgress } from "@/hooks/useTopicProgress";
import {
  allTopics,
  buildMap,
  currentTopicId,
  type MapRegion,
  type MapTopic,
} from "@/lib/book-map/map";
import type { GameTopic } from "@/lib/games/api";
import { pdfQueries } from "@/lib/pdf-books/queries";
import type { TocChapter } from "@/lib/pdf/toc";
import type { BookRef } from "@/lib/utils/routes";
import { MapRegionSection } from "./MapRegionSection";
import { TopicMenu, type TopicMenuState } from "./TopicMenu";
import { ViewSwitch } from "./ViewSwitch";
import "./book-map.css";

export interface BookMapViewProps {
  book: BookRef & { id: string; title: string; subjectGroup: string; pageCount: number };
  chapters: TocChapter[];
}

export function BookMapView({ book, chapters }: BookMapViewProps) {
  const t = useTranslations("bookMap");
  const regions = useMemo(
    () => buildMap(chapters, book.pageCount, book.subjectGroup),
    [chapters, book.pageCount, book.subjectGroup],
  );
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
    (topic: MapTopic, group: MapRegion["group"], anchor: HTMLElement) =>
      setMenu({ topic, group, anchor }),
    [],
  );

  return (
    <div className="font-game pb-16">
      <div className="mx-auto flex max-w-2xl flex-col items-center gap-4 px-4 py-6 text-center">
        <h1 className="text-2xl font-extrabold text-balance break-words sm:text-3xl">
          {book.title}
        </h1>
        <ViewSwitch book={book} active="map" />
      </div>

      {/* Progress sarlavha ostida yopishib turadi. */}
      <div className="bg-background border-border sticky top-20 z-30 border-y px-4 py-2.5">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <div
            role="progressbar"
            aria-label={t("progress")}
            aria-valuemin={0}
            aria-valuemax={topics.length}
            aria-valuenow={doneCount}
            className="bg-subtle h-3 flex-1 overflow-hidden rounded-full"
          >
            <div
              className="bg-success h-full w-full origin-left rounded-full transition-transform duration-500 motion-reduce:transition-none"
              style={{ transform: `scaleX(${topics.length ? doneCount / topics.length : 0})` }}
            />
          </div>
          <span className="text-sm font-extrabold tabular-nums" data-testid="map-progress">
            {t("count", { done: doneCount, total: topics.length })}
          </span>
        </div>
      </div>

      {regions.map((region) => (
        <MapRegionSection
          key={region.id}
          region={region}
          extras={extras}
          done={done}
          currentId={currentId}
          onOpen={openMenu}
        />
      ))}

      {menu && (
        <TopicMenu
          key={menu.topic.id}
          state={menu}
          book={book}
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
