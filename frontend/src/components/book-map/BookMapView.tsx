"use client";

import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { GameStartModal } from "@/components/games/GameStartModal";
import { useBookPosition } from "@/hooks/useBookPosition";
import { useTopicProgress } from "@/hooks/useTopicProgress";
import { mapBackground } from "@/lib/book-map/backgrounds";
import { allTopics, buildMap, currentTopicId, type MapTopic } from "@/lib/book-map/map";
import type { GameTopic } from "@/lib/games/api";
import { pdfQueries } from "@/lib/pdf-books/queries";
import type { TocChapter } from "@/lib/pdf/toc";
import { groupColor, toSubjectGroup } from "@/lib/subject-colors";
import type { BookRef } from "@/lib/utils/routes";
import { ChapterRail } from "./ChapterRail";
import { MapBackdrop } from "./MapBackdrop";
import { MapHud } from "./MapHud";
import { MapRegionSection } from "./MapRegionSection";
import { TopicMenu, type TopicMenuState } from "./TopicMenu";
import { ViewSwitch } from "./ViewSwitch";
import "./book-map.css";

export interface BookMapViewProps {
  book: BookRef & {
    id: string;
    title: string;
    subject: string;
    subjectTitle: string;
    subjectGroup: string;
    pageCount: number;
  };
  chapters: TocChapter[];
}

/** Joriy mavzu kartasini ekran o'rtasiga olib kelib, fokusni unga beradi. */
function goToTopic(id: string): void {
  const card = document.getElementById(`topic-${id}`);
  if (!card) return;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  card.scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
  card.focus({ preventScroll: true });
}

export function BookMapView({ book, chapters }: BookMapViewProps) {
  const t = useTranslations("bookMap");
  const group = toSubjectGroup(book.subjectGroup) ?? "exact";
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
  const background = mapBackground(book.subject);

  const [menu, setMenu] = useState<TopicMenuState | null>(null);
  const [playing, setPlaying] = useState<GameTopic | null>(null);
  const openMenu = useCallback(
    (topic: MapTopic, anchor: HTMLElement) => setMenu({ topic, group, anchor }),
    [group],
  );

  return (
    <div
      className="map-world font-game relative isolate pb-24"
      data-scenic={background ? true : undefined}
      style={{ "--region": groupColor(group).vars.color } as React.CSSProperties}
    >
      <MapBackdrop src={background} />

      <header className="mx-auto flex max-w-2xl flex-col items-center gap-3 px-4 pt-8 pb-5 text-center">
        <span className="map-glass rounded-full px-3.5 py-1 text-sm font-bold">
          {t("subjectGrade", { subject: book.subjectTitle, grade: book.grade })}
        </span>
        <h1 className="map-title text-3xl leading-tight font-extrabold text-balance break-words sm:text-4xl">
          {book.title}
        </h1>
        <ViewSwitch book={book} active="map" />
      </header>

      <MapHud
        done={doneCount}
        total={topics.length}
        onContinue={currentId ? () => goToTopic(currentId) : null}
      />
      <ChapterRail regions={regions} done={done} />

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
