"use client";

import { useMemo, useState } from "react";
import { BookOpen, ChevronDown, CircleHelp, Play, Sparkles } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { GameTopic } from "@/lib/games/api";
import {
  limitSections,
  sectionRows,
  sectionsOf,
  type GameTopicGroup,
  type TopicSection,
} from "@/lib/games/groups";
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
  wide = false,
  lastPartial = false,
  className,
}: {
  groups: GameTopicGroup[];
  query?: string;
  onOpen: (topic: GameTopic) => void;
  /** Bitta ustun, to'liq kenglik (bitta fan tanlanganda). */
  wide?: boolean;
  /** Oxirgi guruh chala (keyingi sahifa yuklanmagan): soni «N+» bo'lib ko'rinadi. */
  lastPartial?: boolean;
  className?: string;
}) {
  return (
    <div
      data-testid="game-topics"
      data-wide={wide || undefined}
      className={cn("grid items-start gap-5", !wide && "xl:grid-cols-2", className)}
    >
      {groups.map((group, index) => (
        <TopicGroup
          key={group.key}
          group={group}
          query={query}
          index={index}
          partial={lastPartial && index === groups.length - 1}
          onOpen={onOpen}
        />
      ))}
    </div>
  );
}

function TopicGroup({
  group,
  query,
  index,
  partial,
  onOpen,
}: {
  group: GameTopicGroup;
  query?: string;
  index: number;
  partial: boolean;
  onOpen: (topic: GameTopic) => void;
}) {
  const t = useTranslations("games");
  const locale = useLocale() as Locale;
  const [expanded, setExpanded] = useState(false);
  const subject = group.subject ? getLocalized(group.subject.title, locale) : null;
  const title = group.textbook ? getLocalized(group.textbook.title, locale) : t("groups.freeTitle");
  // Ichida boblar: bob qatori ajralib turadi, uning mavzulari ostida chiziq bilan.
  const sections = useMemo(() => sectionsOf(group.topics), [group.topics]);
  const total = sectionRows(sections);
  // Qidiruvda hamma topilgan mavzu ko'rinsin.
  const open = expanded || Boolean(query);
  const visible = open ? sections : limitSections(sections, COLLAPSED_TOPICS);
  const hidden = total - sectionRows(visible);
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
            {partial
              ? t("groups.topicsPartial", { count: group.topics.length })
              : t("groups.topics", { count: group.topics.length })}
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

      <div className="flex flex-col gap-1 px-2 py-2">
        {visible.map((section) => (
          <SectionBlock
            key={section.key || "free"}
            section={section}
            query={query}
            onOpen={onOpen}
          />
        ))}
      </div>

      {(hidden > 0 || (expanded && !query && total > COLLAPSED_TOPICS)) && (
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

/** Bob: sarlavha (bob o'ynalsa — bosiladigan qator) va uning mavzulari chap chiziq bilan. */
function SectionBlock({
  section,
  query,
  onOpen,
}: {
  section: TopicSection;
  query?: string;
  onOpen: (topic: GameTopic) => void;
}) {
  const t = useTranslations("games");
  const nested = section.title !== null;
  return (
    <div data-testid="game-topic-section" className="flex flex-col">
      {section.chapter ? (
        <TopicRow
          topic={section.chapter}
          query={query}
          chapter
          onOpen={() => onOpen(section.chapter!)}
        />
      ) : (
        section.title && (
          <p className="flex min-h-10 items-center gap-2 px-2.5 pt-1.5">
            <ChapterBadge label={t("groups.chapter")} />
            <span className="text-foreground min-w-0 text-[15px] leading-snug font-extrabold">
              <Highlight text={section.title} query={query} />
            </span>
          </p>
        )
      )}
      {section.topics.length > 0 && (
        <ul
          className={cn(
            "flex flex-col",
            nested && "ml-[22px] border-l-2 border-[var(--subject-soft-2)] pl-2",
          )}
        >
          {section.topics.map((topic) => (
            <li key={topic.id}>
              <TopicRow topic={topic} query={query} onOpen={() => onOpen(topic)} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ChapterBadge({ label }: { label: string }) {
  return (
    <span className="flex-none rounded-md bg-[var(--subject)] px-1.5 py-0.5 text-[10px] leading-none font-extrabold tracking-[0.6px] text-white uppercase">
      {label}
    </span>
  );
}

/** Savollar soni — ikonka va raqam (to'liq matn `title` va qator `aria-label` ida). */
function QuestionCount({ count }: { count: number }) {
  const t = useTranslations("games");
  return (
    <span
      title={t("card.questions", { count })}
      className="bg-subtle flex h-7 flex-none items-center gap-1 rounded-full px-2 text-xs font-bold text-[var(--game-text-2)] tabular-nums"
    >
      <CircleHelp className="size-3.5" strokeWidth={2.4} aria-hidden />
      {count}
    </span>
  );
}

function TopicRow({
  topic,
  query,
  chapter = false,
  onOpen,
}: {
  topic: GameTopic;
  query?: string;
  /** Bob qatori: nishon va qalin sarlavha. */
  chapter?: boolean;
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
      data-chapter={chapter || undefined}
      className={cn(
        "group/row hover:bg-subtle focus-visible:ring-game-indigo/50 flex items-center gap-2.5 rounded-xl px-2.5 transition-colors focus-visible:ring-4 focus-visible:outline-none",
        chapter ? "min-h-12 py-2" : "min-h-11 py-1.5",
      )}
    >
      {chapter ? (
        <ChapterBadge label={t("groups.chapter")} />
      ) : (
        <span aria-hidden className="size-1.5 flex-none rounded-full bg-[var(--subject)]" />
      )}
      <span
        className={cn(
          "min-w-0 flex-1 text-[15px] leading-snug",
          chapter ? "text-foreground font-extrabold" : "text-foreground/90 font-medium",
        )}
      >
        <Highlight text={topic.title} query={query} />
      </span>
      <QuestionCount count={topic.question_count} />
      <span
        aria-hidden
        className="bg-game-banner text-game-brand-ink group-hover/row:bg-game-indigo flex size-8 flex-none items-center justify-center rounded-full transition-colors group-hover/row:text-white"
      >
        <Play className="size-3 fill-current" />
      </span>
    </a>
  );
}
