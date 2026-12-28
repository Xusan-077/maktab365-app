"use client";

import { BookOpen, Check, ListChecks, Presentation, Star } from "lucide-react";
import { useTranslations } from "next-intl";
import { trackEvent } from "@/lib/analytics/ga";
import type { MapTopic, TopicStatus } from "@/lib/book-map/map";
import { Link } from "@/lib/i18n/navigation";
import type { BookMapItem } from "@/lib/pdf-books/api";
import type { SubjectGroup } from "@/lib/pdf/grade-groups";
import { cn } from "@/lib/utils/cn";
import { presentationPath, readerPagePath, topicTestPath, type BookRef } from "@/lib/utils/routes";
import { TopicCover } from "./region-art";

const ACTION =
  "inline-flex h-10 min-w-0 flex-none items-center justify-center gap-1.5 rounded-xl px-2 text-sm font-semibold transition-colors focus-visible:ring-4 focus-visible:ring-primary-500/60 focus-visible:outline-none";
const SECONDARY = cn(ACTION, "map-action flex-1");

export interface TopicNodeProps {
  topic: MapTopic;
  book: BookRef;
  subject: string;
  group: SubjectGroup;
  extra: BookMapItem | undefined;
  status: TopicStatus;
  stars: number;
  next: boolean;
}

/** Mavzu kartasi: fon, nom, holat va uchta harakat (o'qish, taqdimot, test). */
export function TopicNode({
  topic,
  book,
  subject,
  group,
  extra,
  status,
  stars,
  next,
}: TopicNodeProps) {
  const t = useTranslations("studentMap");
  const hasSlides = extra?.has_presentation || topic.hasSlides;
  const titleId = `topic-${topic.id}`;
  return (
    <article
      aria-labelledby={titleId}
      data-testid="map-topic"
      data-status={status}
      data-next={next || undefined}
      aria-current={next ? "step" : undefined}
      className="map-card relative flex w-[13.5rem] flex-col rounded-[1.25rem] sm:w-60"
    >
      {next && (
        <span className="map-next-tag absolute -top-3 left-1/2 z-10 -translate-x-1/2 rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap">
          {t("next")}
        </span>
      )}
      <div className="relative m-1.5 mb-0 h-20 flex-none overflow-hidden rounded-[0.9rem]">
        {extra?.image ? (
          // eslint-disable-next-line @next/next/no-img-element -- admin rasmi: o'lchami noma'lum, lazy
          <img
            src={extra.image}
            alt=""
            loading="lazy"
            decoding="async"
            className="size-full object-cover"
          />
        ) : (
          <TopicCover group={group} index={topic.number} />
        )}
        <span className="map-chip absolute bottom-2 left-2 flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-semibold tabular-nums">
          {topic.number}
        </span>
        <StatusBadge status={status} stars={stars} />
      </div>
      <div className="flex flex-col gap-2.5 p-3">
        <h3
          id={titleId}
          className="map-card-title line-clamp-2 min-h-10 text-sm leading-snug font-semibold break-words"
        >
          {topic.title}
        </h3>
        <Link
          href={readerPagePath(book, topic.startPage)}
          className={cn(ACTION, "map-action-primary")}
          onClick={() =>
            trackEvent("topic_open", { grade: book.grade, subject, topicId: topic.id })
          }
        >
          <BookOpen className="size-4 flex-none" aria-hidden />
          {t("read")}
        </Link>
        {(hasSlides || extra?.test_available) && (
          <div className="flex gap-2">
            {hasSlides && (
              <Link
                href={
                  extra?.has_presentation
                    ? presentationPath(book, topic.id)
                    : `${readerPagePath(book, topic.startPage)}&slides=${topic.id}`
                }
                className={SECONDARY}
              >
                <Presentation className="size-4 flex-none" aria-hidden />
                <span className="truncate">{t("presentation")}</span>
              </Link>
            )}
            {extra?.test_available && (
              <Link href={topicTestPath(book, topic.id)} className={SECONDARY}>
                <ListChecks className="size-4 flex-none" aria-hidden />
                <span className="truncate">{t("test")}</span>
              </Link>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

function StatusBadge({ status, stars }: { status: TopicStatus; stars: number }) {
  const t = useTranslations("studentMap.status");
  if (status === "new") return <span className="sr-only">{t("new")}</span>;
  const passed = status === "passed";
  return (
    <span
      data-kind={status}
      className="map-status absolute top-2 right-2 flex h-7 items-center gap-1 rounded-full px-2 text-xs font-semibold"
    >
      {passed ? (
        <span role="img" aria-label={t("passed", { stars })} className="flex gap-0.5">
          {[1, 2, 3].map((n) => (
            <Star
              key={n}
              className={cn("size-3.5", n <= stars ? "fill-current" : "opacity-40")}
              aria-hidden
            />
          ))}
        </span>
      ) : (
        <>
          <Check className="size-3.5" strokeWidth={2.5} aria-hidden />
          {t("read")}
        </>
      )}
    </span>
  );
}
