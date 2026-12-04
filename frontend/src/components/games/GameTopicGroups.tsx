"use client";

import { useState } from "react";
import { BookOpen, ChevronDown, CircleHelp, Play, Sparkles } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { GameTopic } from "@/lib/games/api";
import type { GameTopicGroup } from "@/lib/games/groups";
import { subjectTone } from "@/lib/games/subject-tone";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { gameTopicPath, pdfBookPath } from "@/lib/utils/routes";

/** Yig'iq guruhda shuncha mavzu ko'rinadi; qolgani «Yana N ta mavzu» bilan ochiladi. */
export const COLLAPSED_TOPICS = 5;

/** Qidirilgan so'zni ajratib ko'rsatadi. */
function Highlight({ text, query }: { text: string; query?: string }) {
  const at = query ? text.toLowerCase().indexOf(query.toLowerCase()) : -1;
  if (!query || at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark className="bg-game-gold-ring text-foreground rounded-[4px]">
        {text.slice(at, at + query.length)}
      </mark>
      {text.slice(at + query.length)}
    </>
  );
}

/**
 * Mavzular darslik bo'yicha ro'yxatlarda: har darslik — bitta karta (sarlavhada fan, sinf, darslik
 * nomi va darslikka havola; ostida mavzu qatorlari). Qator — mavzu sahifasiga havola
 * (qidiruv tizimlari uchun); oddiy bosishda modal ochiladi, Ctrl/⌘ bilan — sahifa yangi oynada.
 */
export function GameTopicGroups({
  groups,
  query,
  onOpen,
  className,
}: {
  groups: GameTopicGroup[];
  query?: string;
  onOpen: (topic: GameTopic) => void;
  className?: string;
}) {
  return (
    <div
      data-testid="game-topics"
      className={cn("grid items-start gap-5 xl:grid-cols-2", className)}
    >
      {groups.map((group, index) => (
        <TopicGroup key={group.key} group={group} query={query} index={index} onOpen={onOpen} />
      ))}
    </div>
  );
}

function TopicGroup({
  group,
  query,
  index,
  onOpen,
}: {
  group: GameTopicGroup;
  query?: string;
  index: number;
  onOpen: (topic: GameTopic) => void;
}) {
  const t = useTranslations("games");
  const locale = useLocale() as Locale;
  const [expanded, setExpanded] = useState(false);
  const subject = group.subject ? getLocalized(group.subject.title, locale) : null;
  const title = group.textbook ? getLocalized(group.textbook.title, locale) : t("groups.freeTitle");
  // Qidiruvda hamma topilgan mavzu ko'rinsin.
  const open = expanded || Boolean(query);
  const visible = open ? group.topics : group.topics.slice(0, COLLAPSED_TOPICS);
  const hidden = group.topics.length - visible.length;
  const headingId = `game-group-${group.key.replace(/[^a-z0-9-]/gi, "-")}`;

  return (
    <section
      aria-labelledby={headingId}
      data-subject-tone={subjectTone(group.subject?.slug)}
      data-testid="game-topic-group"
      className="game-anim-up border-border bg-surface flex min-w-0 flex-col overflow-hidden rounded-[22px] border-2"
      style={{ animationDelay: `${Math.min(index, 7) * 50}ms`, animationFillMode: "both" }}
    >
      <header className="flex items-start gap-3 bg-[var(--subject-soft)] px-[18px] py-4">
        <span aria-hidden className="mt-1 h-10 w-1.5 flex-none rounded-full bg-[var(--subject)]" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="flex min-w-0 items-center gap-1.5 text-xs font-extrabold tracking-[0.6px] text-[var(--subject-ink)] uppercase">
            {group.textbook ? null : <Sparkles className="size-3.5 flex-none" aria-hidden />}
            <span className="flex-none">{t("page.grade", { grade: group.grade })}</span>
            {subject && (
              <>
                <span aria-hidden>·</span>
                <span className="truncate" title={subject}>
                  {subject}
                </span>
              </>
            )}
          </p>
          <h3 id={headingId} className="text-lg leading-tight font-extrabold">
            <Highlight text={title} query={query} />
          </h3>
        </div>
        <div className="flex flex-none flex-col items-end gap-1.5">
          <span className="bg-surface rounded-full px-2.5 py-1 text-xs font-extrabold text-[var(--subject-ink)]">
            {t("groups.topics", { count: group.topics.length })}
          </span>
          {group.textbook && (
            <Link
              href={pdfBookPath({ grade: group.grade, slug: group.textbook.slug })}
              className="text-link flex items-center gap-1 text-xs font-bold hover:underline"
            >
              <BookOpen className="size-3.5" aria-hidden />
              {t("groups.textbook")}
            </Link>
          )}
        </div>
      </header>

      <ul className="divide-border flex flex-col divide-y px-2 py-1.5">
        {visible.map((topic) => (
          <li key={topic.id}>
            <TopicRow topic={topic} query={query} onOpen={() => onOpen(topic)} />
          </li>
        ))}
      </ul>

      {(hidden > 0 || (expanded && !query && group.topics.length > COLLAPSED_TOPICS)) && (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={open}
          className="text-game-indigo hover:bg-subtle focus-visible:ring-game-indigo/50 border-border flex items-center justify-center gap-1.5 border-t py-3 text-sm font-extrabold focus-visible:ring-4 focus-visible:outline-none focus-visible:ring-inset"
        >
          {hidden > 0 ? t("groups.showMore", { count: hidden }) : t("groups.showLess")}
          <ChevronDown
            className={cn("size-4 transition-transform", !hidden && "rotate-180")}
            aria-hidden
          />
        </button>
      )}
    </section>
  );
}

function TopicRow({
  topic,
  query,
  onOpen,
}: {
  topic: GameTopic;
  query?: string;
  onOpen: () => void;
}) {
  const t = useTranslations("games");
  const locale = useLocale();
  return (
    <a
      href={`/${locale}${gameTopicPath(topic.slug)}`}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        onOpen();
      }}
      aria-label={t("card.open", { topic: topic.title })}
      data-testid="game-topic-open"
      className="group/row hover:bg-subtle focus-visible:ring-game-indigo/50 flex min-h-12 items-center gap-3 rounded-xl px-2.5 py-2 transition-colors focus-visible:ring-4 focus-visible:outline-none"
    >
      <span aria-hidden className="size-2 flex-none rounded-full bg-[var(--subject)]" />
      <span className="min-w-0 flex-1 leading-snug font-bold">
        <Highlight text={topic.title} query={query} />
      </span>
      <span
        title={t("card.questions", { count: topic.question_count })}
        className="flex flex-none items-center gap-1 text-xs text-[var(--game-text-2)]"
      >
        <CircleHelp className="size-3.5" aria-hidden />
        {topic.question_count}
      </span>
      <span
        aria-hidden
        className="bg-game-banner text-game-brand-ink group-hover/row:bg-game-indigo flex size-8 flex-none items-center justify-center rounded-full transition-colors group-hover/row:text-white"
      >
        <Play className="size-3 fill-current" />
      </span>
    </a>
  );
}
