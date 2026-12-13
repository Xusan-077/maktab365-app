"use client";

import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { GameStartModal } from "@/components/games/GameStartModal";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/site/Breadcrumbs";
import { useBookPosition } from "@/hooks/useBookPosition";
import { useTopicProgress } from "@/hooks/useTopicProgress";
import {
  allTopics,
  bookPercent,
  buildMap,
  coveredTopics,
  currentTopicId,
  topicStatus,
  type MapTopic,
  type TopicStatus,
} from "@/lib/book-map/map";
import type { GameTopic } from "@/lib/games/api";
import { gameQueries } from "@/lib/games/queries";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { Link } from "@/lib/i18n/navigation";
import type { PdfBookDetail } from "@/lib/pdf-books/api";
import { pdfQueries } from "@/lib/pdf-books/queries";
import { toSubjectGroup } from "@/lib/subject-colors";
import { gameTopicSlug, readerPath } from "@/lib/utils/routes";
import { MapRegionSection } from "./MapRegionSection";

/** Darslik mundarijasi — mavzular xaritasi (Gemini fonida egri yo'l). */
export function TopicMap({
  book,
  breadcrumbs,
}: {
  book: PdfBookDetail;
  breadcrumbs: BreadcrumbItem[];
}) {
  const t = useTranslations("studentMap");
  const locale = useLocale() as Locale;
  const queryClient = useQueryClient();
  const group = toSubjectGroup(book.subject_group) ?? "exact";
  const bookRef = { grade: book.grade, slug: book.slug };
  const regions = useMemo(
    () => buildMap(book.chapters, book.page_count),
    [book.chapters, book.page_count],
  );
  const topics = useMemo(() => allTopics(regions), [regions]);
  const map = useQuery(pdfQueries.bookMap(book.id));
  const extras = useMemo(
    () => new Map((map.data ?? []).map((item) => [item.chapter_id, item])),
    [map.data],
  );
  const { done, scores, ready } = useTopicProgress(book.id);
  const position = useBookPosition(book.id);
  const statuses = useMemo(
    () => new Map<string, TopicStatus>(topics.map((t) => [t.id, topicStatus(t.id, done, scores)])),
    [topics, done, scores],
  );
  const covered = useMemo(() => coveredTopics(topics, done, scores), [topics, done, scores]);
  const nextId = ready && position.ready ? currentTopicId(topics, covered, position.page) : null;
  const read = topics.filter((topic) => done.has(topic.id)).length;
  const passed = [...statuses.values()].filter((s) => s === "passed").length;
  const percent = bookPercent(topics.length, covered.size);

  const [playing, setPlaying] = useState<GameTopic | null>(null);
  const play = (topic: MapTopic) => {
    void queryClient
      .query(gameQueries.topic(gameTopicSlug(topic.id)))
      .then((game) => game && setPlaying(game))
      .catch(() => undefined);
  };

  return (
    // Fon butun ish maydonida: `<main>` padding'i manfiy chekka bilan bekor qilinadi, ichida qaytariladi.
    <div className="map-world -mx-4 -mt-6 -mb-[calc(5.5rem+env(safe-area-inset-bottom))] flex flex-1 flex-col gap-6 px-4 pt-6 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:-mx-6 sm:px-6 lg:-mt-8 lg:-mb-8 lg:pt-8 lg:pb-8">
      <div className="map-banner self-start rounded-full px-4 py-1.5">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <section
        aria-labelledby="map-book-title"
        className="border-ds-line bg-ds-surface mx-auto flex w-full max-w-4xl flex-col gap-4 rounded-3xl border p-5 sm:flex-row sm:items-center sm:gap-6 sm:p-6"
      >
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <h1 id="map-book-title" className="text-ds-ink text-xl font-medium break-words">
            {getLocalized(book.title, locale)}
          </h1>
          <div className="flex items-center gap-3">
            <div
              role="progressbar"
              aria-label={t("progress")}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              className="bg-ds-line h-2 flex-1 overflow-hidden rounded-full"
            >
              <div
                className="bg-ds-ok h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none"
                style={{ width: `${percent}%` }}
              />
            </div>
            <span
              className="text-ds-ink text-2xl font-light tabular-nums"
              data-testid="map-progress"
            >
              {t("percent", { percent })}
            </span>
          </div>
          <p className="text-ds-muted text-sm">
            {t("summary", { read, passed, total: topics.length })}
          </p>
        </div>
        <Link
          href={readerPath(bookRef)}
          className="map-action-primary focus-visible:ring-primary-500/60 inline-flex h-11 flex-none items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold transition-colors focus-visible:ring-4 focus-visible:outline-none"
        >
          <BookOpen className="size-4" aria-hidden />
          {t("continue")}
        </Link>
      </section>

      <div className="mx-auto flex w-full max-w-4xl flex-col gap-2 pb-8">
        {regions.map((region) => (
          <MapRegionSection
            key={region.id}
            region={region}
            book={bookRef}
            group={group}
            extras={extras}
            statuses={statuses}
            scores={scores}
            nextId={nextId}
            onPlay={play}
          />
        ))}
      </div>

      {playing && <GameStartModal topic={playing} onClose={() => setPlaying(null)} />}
    </div>
  );
}
