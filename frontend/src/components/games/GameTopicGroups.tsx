"use client";

import { useMemo, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { BookOpen, ChevronDown, CircleHelp, Play, Sparkles } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { GAME_SUBJECT_PAGE_SIZE, GAME_TOPICS_PER_SUBJECT, type GameTopic } from "@/lib/games/api";
import type { GameFilters } from "@/lib/games/filters";
import {
  groupTopicsByTextbook,
  sectionsOf,
  type GameSubjectGroup,
  type GameTopicGroup,
  type TopicSection,
} from "@/lib/games/groups";
import { gameQueries } from "@/lib/games/queries";
import { subjectTone } from "@/lib/games/subject-tone";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { gameTopicPath, pdfBookPath } from "@/lib/utils/routes";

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
 * Mavzular fan kartalarida: har fandan boshidagi `GAME_TOPICS_PER_SUBJECT` ta mavzu (server shunday
 * beradi), «Yana N ta mavzu» shu fan mavzularini `GAME_SUBJECT_PAGE_SIZE` tadan ochadi. Karta ichida
 * mavzular darsliklar bo'yicha (sinf, darslik nomi va havolasi), darslik ichida — boblar. Qator —
 * mavzu sahifasiga havola (qidiruv tizimlari uchun); oddiy bosishda modal, Ctrl/⌘ bilan — yangi oyna.
 */
export function GameTopicGroups({
  groups,
  filters = {},
  totals,
  onOpen,
  wide = false,
  className,
}: {
  groups: GameSubjectGroup[];
  /** Joriy filtrlar: fan kartasi ochilganda so'rov shular bilan (fan — kartaniki). */
  filters?: GameFilters;
  /** Fan bo'yicha jami mavzular (`facets`); yo'q bo'lsa — yuklanganlari. */
  totals?: ReadonlyMap<string, number>;
  onOpen: (topic: GameTopic) => void;
  /** Bitta ustun, to'liq kenglik (bitta fan tanlanganda). */
  wide?: boolean;
  className?: string;
}) {
  return (
    <div
      data-testid="game-topics"
      data-wide={wide || undefined}
      // Bir qatordagi kartalar bir xil balandlikda (stretch), «Yana» tugmasi pastda. Karta ochilganda
      // qo'shnisi u bilan birga bo'sh cho'zilmasin — shunda kartalar o'z balandligida.
      className={cn(
        "grid gap-5 [&:has([data-expanded])]:items-start",
        !wide && "xl:grid-cols-2",
        className,
      )}
    >
      {groups.map((group, index) => (
        <SubjectCard
          key={group.key}
          group={group}
          filters={filters}
          total={group.subject ? totals?.get(group.subject.slug) : undefined}
          index={index}
          onOpen={onOpen}
        />
      ))}
    </div>
  );
}

function SubjectCard({
  group,
  filters,
  total: knownTotal,
  index,
  onOpen,
}: {
  group: GameSubjectGroup;
  filters: GameFilters;
  total?: number;
  index: number;
  onOpen: (topic: GameTopic) => void;
}) {
  const t = useTranslations("games");
  const locale = useLocale() as Locale;
  const slug = group.subject?.slug;
  const [expanded, setExpanded] = useState(false);
  const more = useInfiniteQuery({
    ...gameQueries.subjectTopics({ ...filters, subject: slug }),
    enabled: expanded && Boolean(slug),
  });
  const loaded = expanded ? more.data?.pages.flatMap((page) => page.results) : undefined;
  const topics = loaded?.length ? loaded : group.topics;
  const total = Math.max(
    more.data?.pages[0]?.count ?? knownTotal ?? group.topics.length,
    topics.length,
  );
  const hidden = slug ? total - topics.length : 0;
  const loading = expanded && (more.isFetching || more.isPending);
  const books = useMemo(() => groupTopicsByTextbook(topics), [topics]);
  const query = filters.q;
  const title = group.subject ? getLocalized(group.subject.title, locale) : t("groups.freeTitle");
  const headingId = `game-subject-${group.key.replace(/[^a-z0-9-]/gi, "-")}`;

  const showMore = () => {
    if (!expanded) setExpanded(true);
    else void more.fetchNextPage();
  };

  return (
    <section
      aria-labelledby={headingId}
      aria-busy={loading || undefined}
      data-subject-tone={subjectTone(slug)}
      data-testid="game-topic-group"
      data-expanded={expanded || undefined}
      className="game-anim-up border-border bg-surface flex min-w-0 flex-col overflow-hidden rounded-[22px] border-2"
      style={{ animationDelay: `${Math.min(index, 7) * 50}ms`, animationFillMode: "both" }}
    >
      <header className="flex items-center gap-3 bg-[var(--subject-soft)] px-[18px] py-4">
        <span aria-hidden className="h-9 w-1.5 flex-none rounded-full bg-[var(--subject)]" />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          {filters.grade && (
            <p className="text-xs font-extrabold tracking-[0.6px] text-[var(--subject-ink)] uppercase">
              {t("page.grade", { grade: filters.grade })}
            </p>
          )}
          <h3 id={headingId} className="text-lg leading-tight font-extrabold">
            {group.subject ? (
              title
            ) : (
              <span className="flex items-center gap-1.5">
                <Sparkles className="size-4 flex-none" aria-hidden />
                {title}
              </span>
            )}
          </h3>
        </div>
        <span className="bg-surface flex-none rounded-full px-2.5 py-1 text-xs font-extrabold text-[var(--subject-ink)]">
          {t("groups.topics", { count: total })}
        </span>
      </header>

      <div className="flex flex-1 flex-col gap-1 px-2 py-2">
        {books.map((book) => (
          <div key={book.key} data-testid="game-topic-book" className="flex flex-col">
            <BookHeading group={book} query={query} />
            {sectionsOf(book.topics).map((section) => (
              <SectionBlock
                key={section.key || "free"}
                section={section}
                query={query}
                onOpen={onOpen}
              />
            ))}
          </div>
        ))}
      </div>

      {(hidden > 0 || (expanded && total > GAME_TOPICS_PER_SUBJECT)) && (
        <button
          type="button"
          onClick={hidden > 0 ? showMore : () => setExpanded(false)}
          disabled={loading}
          aria-expanded={hidden <= 0}
          className="text-game-indigo hover:bg-subtle focus-visible:ring-game-indigo/50 border-border flex items-center justify-center gap-1.5 border-t py-3 text-sm font-extrabold focus-visible:ring-4 focus-visible:outline-none focus-visible:ring-inset disabled:opacity-60"
        >
          {loading
            ? t("page.loading")
            : hidden > 0
              ? t("groups.showMore", { count: Math.min(hidden, GAME_SUBJECT_PAGE_SIZE) })
              : t("groups.showLess")}
          {!loading && (
            <ChevronDown
              className={cn("size-4 transition-transform", hidden <= 0 && "rotate-180")}
              aria-hidden
            />
          )}
        </button>
      )}
    </section>
  );
}

/** Karta ichidagi darslik sarlavhasi: sinf, darslik nomi (erkin mavzularda — «Erkin mavzular») va havola. */
function BookHeading({ group, query }: { group: GameTopicGroup; query?: string }) {
  const t = useTranslations("games");
  const locale = useLocale() as Locale;
  const title = group.textbook ? getLocalized(group.textbook.title, locale) : t("groups.freeTitle");
  return (
    <div className="flex min-h-9 items-center gap-2 px-2.5 pt-2 pb-1">
      <p className="min-w-0 flex-1 truncate text-xs font-extrabold tracking-[0.4px] text-[var(--subject-ink)] uppercase">
        {t("page.grade", { grade: group.grade })}
        <span aria-hidden> · </span>
        <Highlight text={title} query={query} />
      </p>
      {group.textbook && (
        <Link
          href={pdfBookPath({ grade: group.grade, slug: group.textbook.slug })}
          className="text-link flex flex-none items-center gap-1 text-xs font-bold hover:underline"
        >
          <BookOpen className="size-3.5" aria-hidden />
          {t("groups.textbook")}
        </Link>
      )}
    </div>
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
