"use client";

import { useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Check, Dices, Gamepad2, ListFilter, Search, SearchX, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Skeleton } from "@/components/ui/Skeleton";
import { Reveal } from "@/components/ui/reveal";
import type { GameTopic } from "@/lib/games/api";
import {
  gamesHref,
  GRADES,
  parseGameFilters,
  QUERY_MAX_LENGTH,
  type GameFilters,
} from "@/lib/games/filters";
import { groupTopicsBySubject } from "@/lib/games/groups";
import { gameQueries } from "@/lib/games/queries";
import { subjectTone } from "@/lib/games/subject-tone";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { useRouter } from "@/lib/i18n/navigation";
import { ROUTES } from "@/lib/utils/routes";
import { cn } from "@/lib/utils/cn";
import { ghostButton, primaryButton } from "./AnswerFeedback";
import { WordLanguageCards } from "@/components/word-game/WordLanguageCards";
import { GameStartModal } from "./GameStartModal";
import { GameTopicGroups } from "./GameTopicGroups";

export const SEARCH_DEBOUNCE_MS = 300;

const smallButton = "h-[46px] min-w-0 rounded-lg px-5 text-[15px]";
const stepLabel = "text-muted px-1 text-[13px] font-medium";

/** Faol filtr belgisi: bosilsa shu filtr olib tashlanadi. */
function FilterChip({
  label,
  removeLabel,
  onRemove,
  tone,
}: {
  label: string;
  removeLabel: string;
  onRemove: () => void;
  /** Fan chipi — fan rangida. */
  tone?: number;
}) {
  return (
    <button
      type="button"
      onClick={onRemove}
      aria-label={removeLabel}
      data-subject-tone={tone}
      className={cn(
        "game-anim-pop-in focus-visible:ring-game-indigo/50 flex h-8 items-center gap-1.5 rounded-full pr-1.5 pl-3 text-[13px] font-medium text-white transition-transform duration-150 [animation-duration:.25s] hover:-translate-y-0.5 focus-visible:ring-4 focus-visible:outline-none",
        tone === undefined ? "bg-game-indigo" : "bg-[var(--subject)]",
      )}
    >
      {label}
      <span className="flex size-5 items-center justify-center rounded-full bg-white/20">
        <X className="size-3" strokeWidth={3} aria-hidden />
      </span>
    </button>
  );
}

/** Tanlov doirachasi (fan qatorining o'ng chetida). */
function CheckMark({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-5 flex-none items-center justify-center rounded-full border-2 transition-colors",
        on ? "border-[var(--subject)] bg-[var(--subject)] text-white" : "border-border bg-surface",
      )}
    >
      {on && <Check className="size-3" strokeWidth={4} />}
    </span>
  );
}

/**
 * `/games`: chapda filtr paneli (1. fan — ro'yxat, 2. sinf — raqamlar; sonlari `facets` dan,
 * telefonda panel natijalar ustida, fanlar gorizontal aylanadi), o'ngda qidiruv (300 ms) va
 * mavzu kartalari. Hammasi URL'da (`?q=&grade=&subject=`). Kartani bosish — modal, o'yinni
 * foydalanuvchi o'sha yerda tanlaydi.
 */
export function GamesView({ basePath = ROUTES.games }: { basePath?: string }) {
  const t = useTranslations("games.page");
  const tw = useTranslations("wordGame");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const searchParams = useSearchParams();
  const filters = useMemo(() => parseGameFilters(searchParams), [searchParams]);
  const [, startTransition] = useTransition();
  const [query, setQuery] = useState(filters.q ?? "");
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Debounce taymeri ishlaganda eng so'nggi filtrlar (oradan chip bosilgan bo'lishi mumkin).
  const latest = useRef(filters);
  useEffect(() => {
    latest.current = filters;
  });
  useEffect(() => () => clearTimeout(timer.current), []);
  const [active, setActive] = useState<GameTopic | null>(null);
  const [rolling, setRolling] = useState(false);

  // "/" — qidiruvga o'tish.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, dialog, [contenteditable='true']")) return;
      event.preventDefault();
      input.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // O'zimiz yozgan `q` — URL'ga yetib kelganda inputni qayta yozmaslik uchun (yozish davom etayotgan bo'lishi mumkin).
  const [pushedQ, setPushedQ] = useState(filters.q);
  const navigate = (next: GameFilters) => {
    clearTimeout(timer.current);
    setPushedQ(next.q);
    startTransition(() => router.replace(gamesHref(next, basePath), { scroll: false }));
  };

  // Yozilgan matn 300ms to'xtagach URL'ga; URL'dagisi bilan bir xil bo'lsa hech narsa qilinmaydi.
  const onQueryChange = (value: string) => {
    setQuery(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const q = value.trim() || undefined;
      if (q !== latest.current.q) navigate({ ...latest.current, q });
    }, SEARCH_DEBOUNCE_MS);
  };

  // "Orqaga"/havola bilan URL o'zgarsa input ham shunga moslashadi.
  const [syncedQ, setSyncedQ] = useState(filters.q);
  if (syncedQ !== filters.q) {
    setSyncedQ(filters.q);
    if (filters.q !== pushedQ) setQuery(filters.q ?? "");
  }

  const facets = useQuery(gameQueries.facets(filters));
  const gradeCounts = new Map((facets.data?.grades ?? []).map((row) => [row.grade, row.count]));
  const gradeTotal = [...gradeCounts.values()].reduce((sum, count) => sum + count, 0);
  const subjectRows = facets.data?.subjects ?? [];
  // URL'dagi fan ro'yxatda bo'lmasa ham (0 ta) qator ko'rinib, olib tashlanadigan bo'lsin.
  const subjects =
    filters.subject && !subjectRows.some((row) => row.slug === filters.subject)
      ? [...subjectRows, { slug: filters.subject, title: null, count: 0 }]
      : subjectRows;
  const subjectTotal = subjectRows.reduce((sum, row) => sum + row.count, 0);
  const subjectName = (slug: string) => {
    const row = subjects.find((item) => item.slug === slug);
    return row?.title ? getLocalized(row.title, locale) : slug;
  };

  // Har fandan boshidagi 4 ta mavzu; fan kartasidagi «Yana» qolganini 10 tadan ochadi.
  const topics = useInfiniteQuery(gameQueries.preview(filters));
  const items = useMemo(
    () => topics.data?.pages.flatMap((page) => page.results) ?? [],
    [topics.data],
  );
  const groups = useMemo(() => groupTopicsBySubject(items), [items]);
  const subjectTotals = useMemo(
    () => new Map((facets.data?.subjects ?? []).map((row) => [row.slug, row.count])),
    [facets.data],
  );
  // Jami — fanlar sonlaridan (ko'rinish so'rovi har fandan faqat boshini beradi).
  const count = facets.data
    ? filters.subject
      ? (subjectTotals.get(filters.subject) ?? 0)
      : Math.max(subjectTotal, items.length)
    : items.length;
  const failed = topics.isError && !items.length;
  const filtered = Boolean(filters.grade || filters.subject || filters.q);

  // Yuklangan mavzulardan tasodifiysi — modal shu mavzu bilan ochiladi.
  const playRandom = () => {
    if (!items.length) return;
    setRolling(true);
    setActive(items[Math.floor(Math.random() * items.length)]);
  };

  const heading = [
    filters.subject && subjectName(filters.subject),
    filters.grade && t("grade", { grade: filters.grade }),
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="font-game text-foreground max-w-site mx-auto flex w-full flex-col gap-7 px-4 pt-8 pb-20 font-semibold sm:px-6 sm:pt-10">
      <Reveal immediate>
        <header className="flex flex-wrap items-end justify-between gap-5">
          <div className="flex max-w-[680px] flex-col gap-3">
            <span className="bg-game-banner text-game-brand-ink inline-flex w-fit items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium">
              <Gamepad2 className="size-4" strokeWidth={2.4} aria-hidden />
              {facets.data ? t("badge", { count: facets.data.total }) : t("badgeLoading")}
            </span>
            <h1 className="text-[32px] leading-[1.05] font-medium tracking-[-1.2px] sm:text-[44px] sm:tracking-[-1.5px]">
              {t("title")}
            </h1>
            <p className="text-[17px] leading-normal text-[var(--game-text-2)] sm:text-lg">
              {t("lead")}
            </p>
          </div>
          {items.length > 1 && (
            <button
              type="button"
              onClick={playRandom}
              data-testid="games-random"
              className="group/dice border-border bg-surface hover:border-game-brand-ring focus-visible:ring-game-indigo/50 flex h-[46px] items-center gap-2 rounded-lg border-2 px-[18px] text-[15px] font-medium transition-[transform,box-shadow,border-color] duration-150 focus-visible:ring-4 focus-visible:outline-none active:translate-y-[2px] active:shadow-none"
            >
              <Dices
                className={cn(
                  "text-game-indigo size-5 transition-transform duration-500 group-hover/dice:rotate-[200deg]",
                  rolling && "game-anim-shake",
                )}
                onAnimationEnd={() => setRolling(false)}
                aria-hidden
              />
              {t("random")}
            </button>
          )}
        </header>
      </Reveal>

      <Reveal immediate index={1}>
        <section className="flex flex-col gap-3">
          <h2 className="text-2xl font-medium">{tw("title")}</h2>
          <WordLanguageCards />
        </section>
      </Reveal>

      <div className="grid items-start gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside
          aria-label={t("filtersLabel")}
          // Desktop'da filtr header ostida (u `top-3`, ~64px) ekranda qoladi va ekranga sig'adi:
          // fanlar ko'p bo'lsa faqat ular ro'yxati ichida suriladi, sinflar doim ko'rinadi.
          className="border-border bg-surface flex min-w-0 flex-col gap-5 rounded-2xl border p-4 sm:p-[18px] lg:sticky lg:top-[92px] lg:max-h-[calc(100dvh-108px)] lg:gap-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-medium">
              <ListFilter className="text-game-indigo size-5" strokeWidth={2.4} aria-hidden />
              {t("filtersTitle")}
            </h2>
            {filtered && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  navigate({});
                }}
                className="text-game-indigo focus-visible:ring-game-indigo/50 rounded-md px-1.5 py-1 text-sm font-medium hover:underline focus-visible:ring-4 focus-visible:outline-none"
              >
                {t("clear")}
              </button>
            )}
          </div>

          <div
            role="group"
            aria-labelledby="games-subject-step"
            className="flex flex-col gap-2 lg:min-h-0"
          >
            <span id="games-subject-step" className={stepLabel}>
              {t("subjectStep")}
            </span>
            <div
              className="-mx-4 flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 pb-1 sm:-mx-[18px] sm:px-[18px] lg:-mx-1 lg:min-h-0 lg:[scrollbar-width:thin] lg:flex-col lg:gap-0.5 lg:overflow-x-visible lg:overflow-y-auto lg:overscroll-contain lg:px-1 lg:py-1"
              data-testid="games-subjects"
            >
              <SubjectRow
                label={t("subjectAll")}
                count={subjectTotal}
                selected={!filters.subject}
                onClick={() => navigate({ ...filters, subject: undefined })}
              />
              {subjects.map((row) => {
                const selected = filters.subject === row.slug;
                return (
                  <SubjectRow
                    key={row.slug}
                    tone={subjectTone(row.slug)}
                    label={subjectName(row.slug)}
                    count={row.count}
                    selected={selected}
                    onClick={() =>
                      navigate({ ...filters, subject: selected ? undefined : row.slug })
                    }
                  />
                );
              })}
            </div>
          </div>

          <div
            role="group"
            aria-labelledby="games-grade-step"
            className="border-border flex flex-none flex-col gap-2.5 border-t-2 border-dashed pt-[18px] lg:pt-4"
          >
            <span id="games-grade-step" className={stepLabel}>
              {t("gradeStep")}
            </span>
            <button
              type="button"
              aria-pressed={!filters.grade}
              onClick={() => navigate({ ...filters, grade: undefined })}
              className={cn(gradeButton(!filters.grade), "h-11 text-[15px] font-medium")}
            >
              {t("gradeAll")}
              {facets.data && <> · {gradeTotal}</>}
            </button>
            <div className="grid grid-cols-6 gap-2 lg:grid-cols-4" data-testid="games-grades">
              {/* Sonlar kelguncha hamma sinf (sonsiz) turadi; kelgach o'yini yo'q sinflar yashiriladi. */}
              {GRADES.filter(
                (grade) =>
                  !facets.data || filters.grade === grade || (gradeCounts.get(grade) ?? 0) > 0,
              ).map((grade) => {
                const selected = filters.grade === grade;
                const n = gradeCounts.get(grade) ?? 0;
                return (
                  <button
                    key={grade}
                    type="button"
                    aria-pressed={selected}
                    aria-label={facets.data ? t("gradeOption", { grade, count: n }) : undefined}
                    onClick={() => navigate({ ...filters, grade: selected ? undefined : grade })}
                    className={cn(
                      gradeButton(selected),
                      "flex h-[52px] flex-col items-center justify-center",
                      facets.data && !n && !selected && "opacity-45",
                    )}
                  >
                    <span className="text-lg leading-tight font-medium">{grade}</span>
                    <span
                      className={cn(
                        "text-[11px] font-medium",
                        selected ? "text-white/80" : "text-muted",
                      )}
                    >
                      {facets.data ? n : "\u00a0"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        <section
          aria-labelledby="games-results"
          aria-busy={topics.isFetching}
          className="flex min-w-0 flex-col gap-[18px]"
        >
          <Reveal immediate index={2}>
            <search className="relative block">
              <form
                role="search"
                onSubmit={(event) => {
                  event.preventDefault();
                  navigate({ ...filters, q: query.trim() || undefined });
                }}
              >
                <label htmlFor="games-search" className="sr-only">
                  {t("searchLabel")}
                </label>
                <Search
                  className="text-muted pointer-events-none absolute top-1/2 left-[18px] size-[22px] -translate-y-1/2"
                  strokeWidth={2.4}
                  aria-hidden
                />
                <input
                  id="games-search"
                  ref={input}
                  type="search"
                  value={query}
                  maxLength={QUERY_MAX_LENGTH}
                  onChange={(event) => onQueryChange(event.target.value)}
                  placeholder={t("searchPlaceholder")}
                  autoComplete="off"
                  enterKeyHint="search"
                  className="border-border bg-surface placeholder:text-muted focus:border-game-indigo focus:ring-game-indigo/15 h-14 w-full rounded-lg border-2 pr-14 pl-[54px] text-base font-semibold transition-colors duration-150 outline-none placeholder:font-medium focus:ring-4 sm:pr-[110px] sm:text-[17px] [&::-webkit-search-cancel-button]:hidden"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      navigate({ ...filters, q: undefined });
                      input.current?.focus();
                    }}
                    aria-label={t("clearSearch")}
                    className="bg-subtle hover:bg-border absolute top-1/2 right-2.5 flex size-9 -translate-y-1/2 items-center justify-center rounded-lg"
                  >
                    <X className="size-[18px]" strokeWidth={2.6} aria-hidden />
                  </button>
                ) : (
                  <kbd
                    aria-hidden
                    className="border-border bg-subtle text-muted absolute top-1/2 right-4 hidden -translate-y-1/2 rounded-lg border px-2 py-1 text-[13px] font-semibold sm:block"
                  >
                    /
                  </kbd>
                )}
              </form>
            </search>
          </Reveal>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2 id="games-results" className="text-[22px] font-medium" aria-live="polite">
                {topics.isPending
                  ? t("searching")
                  : failed
                    ? t("resultsTitle")
                    : heading ||
                      (filters.q ? t("resultsFor", { query: filters.q }) : t("allTopics"))}
              </h2>
              {!topics.isPending && !failed && (
                <span className="text-muted text-sm">{t("results", { count })}</span>
              )}
            </div>
            {filtered && (
              <div className="flex flex-wrap items-center gap-2" data-testid="games-active-filters">
                {filters.q && (
                  <FilterChip
                    label={`«${filters.q}»`}
                    removeLabel={t("removeFilter", { name: filters.q })}
                    onRemove={() => {
                      setQuery("");
                      navigate({ ...filters, q: undefined });
                    }}
                  />
                )}
                {filters.subject && (
                  <FilterChip
                    label={subjectName(filters.subject)}
                    tone={subjectTone(filters.subject)}
                    removeLabel={t("removeFilter", { name: subjectName(filters.subject) })}
                    onRemove={() => navigate({ ...filters, subject: undefined })}
                  />
                )}
                {filters.grade && (
                  <FilterChip
                    label={t("grade", { grade: filters.grade })}
                    removeLabel={t("removeFilter", {
                      name: t("grade", { grade: filters.grade }),
                    })}
                    onRemove={() => navigate({ ...filters, grade: undefined })}
                  />
                )}
              </div>
            )}
          </div>

          {topics.isPending ? (
            <TopicsSkeleton />
          ) : failed ? (
            <StateCard
              role="alert"
              tone="error"
              title={t("errorTitle")}
              text={t("error")}
              action={
                <button
                  type="button"
                  onClick={() => void topics.refetch()}
                  className={cn(
                    primaryButton,
                    smallButton,
                    "bg-game-indigo [--press-deep:var(--color-game-indigo-deep)]",
                  )}
                >
                  {t("retry")}
                </button>
              }
            />
          ) : items.length === 0 ? (
            <StateCard
              tone="empty"
              title={t("emptyTitle")}
              text={t("empty")}
              action={
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    navigate({});
                  }}
                  className={cn(ghostButton, smallButton)}
                >
                  {t("resetFilters")}
                </button>
              }
            />
          ) : (
            <>
              <GameTopicGroups
                groups={groups}
                filters={filters}
                totals={subjectTotals}
                onOpen={setActive}
                // Bitta fan tanlanganda (yoki bitta fan bo'lsa) ro'yxat to'liq kenglikda.
                wide={Boolean(filters.subject) || groups.length === 1}
                className={cn(topics.isPlaceholderData && "opacity-60 transition-opacity")}
              />
              {topics.hasNextPage && (
                <div className="mt-2 flex justify-center">
                  <button
                    type="button"
                    onClick={() => void topics.fetchNextPage()}
                    disabled={topics.isFetchingNextPage}
                    className={cn(ghostButton, smallButton, "disabled:opacity-60")}
                  >
                    {topics.isFetchingNextPage ? t("loading") : t("loadMore")}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      <GameStartModal topic={active} onClose={() => setActive(null)} />
    </div>
  );
}

const gradeButton = (selected: boolean) =>
  cn(
    "focus-visible:ring-game-indigo/50 rounded-lg border-2 transition-[transform,border-color,background-color] duration-150 hover:-translate-y-px focus-visible:ring-4 focus-visible:outline-none",
    selected
      ? "border-game-indigo bg-game-indigo text-white"
      : "border-border bg-surface text-foreground hover:border-game-indigo",
  );

/** Fan qatori: rangli belgi (bosh harf), nom, son va tanlov doirachasi. */
function SubjectRow({
  label,
  count,
  selected,
  tone,
  onClick,
}: {
  label: string;
  count: number;
  selected: boolean;
  /** Yo'q — «Barcha fanlar» (brend rangi). */
  tone?: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      data-subject-tone={tone ?? 0}
      className={cn(
        "focus-visible:ring-game-indigo/50 flex min-h-11 shrink-0 items-center gap-2.5 rounded-lg border-2 py-1.5 pr-2.5 pl-1.5 text-left transition-colors duration-150 focus-visible:ring-4 focus-visible:outline-none lg:w-full",
        selected
          ? "border-[var(--subject)] bg-[var(--subject-soft)]"
          : "border-border hover:bg-subtle lg:border-transparent",
        !count && !selected && "opacity-45",
      )}
    >
      <span
        aria-hidden
        className="flex size-7 flex-none items-center justify-center rounded-[8px] bg-[var(--subject)] text-[13px] font-medium text-white"
      >
        {tone === undefined ? <Gamepad2 className="size-4" /> : label.slice(0, 1)}
      </span>
      <span className="min-w-0 flex-1 text-[15px] font-medium whitespace-nowrap lg:truncate">
        {label}
      </span>
      <span className="text-muted text-[13px] font-medium tabular-nums">{count}</span>
      <span className="hidden lg:contents">
        <CheckMark on={selected} />
      </span>
    </button>
  );
}

function StateCard({
  tone,
  title,
  text,
  action,
  role,
}: {
  tone: "error" | "empty";
  title: string;
  text: string;
  action: ReactNode;
  role?: "alert";
}) {
  const Icon = tone === "error" ? X : SearchX;
  return (
    <div
      role={role}
      className="border-border bg-surface rounded-2xl border-2 border-dashed px-5 py-[60px] text-center"
    >
      <div
        className={cn(
          "mx-auto mb-[18px] flex size-24 items-center justify-center rounded-2xl",
          tone === "error"
            ? "bg-game-bad-soft text-game-err-dark"
            : "bg-game-banner text-game-indigo",
        )}
      >
        <Icon className="size-11" strokeWidth={2.3} aria-hidden />
      </div>
      <h3 className="text-[22px] font-medium">{title}</h3>
      <p className="text-muted mx-auto mt-2 mb-5 max-w-[420px]">{text}</p>
      {action}
    </div>
  );
}

function TopicsSkeleton() {
  return (
    <div className="grid items-start gap-5 xl:grid-cols-2" data-testid="game-topics-skeleton">
      {Array.from({ length: 4 }, (_, index) => (
        <div
          key={index}
          className="border-border bg-surface flex flex-col overflow-hidden rounded-2xl border-2"
        >
          <div className="bg-subtle flex flex-col gap-2 px-[18px] py-4">
            <Skeleton className="h-3.5 w-1/3 rounded-full" />
            <Skeleton className="h-5 w-3/5 rounded-[8px]" />
          </div>
          <div className="flex flex-col gap-1 p-3">
            {Array.from({ length: 4 }, (_, row) => (
              <div key={row} className="flex items-center gap-3 px-2 py-2.5">
                <Skeleton className="size-7 rounded-lg" />
                <Skeleton className="h-4 flex-1 rounded-[8px]" />
                <Skeleton className="size-8 rounded-full" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
