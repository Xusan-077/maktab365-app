"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, SpellCheck } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/Skeleton";
import { useSound } from "@/hooks/useSound";
import { Link, useRouter } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { ROUTES, wordSetsPath } from "@/lib/utils/routes";
import { wordGameQueries } from "@/lib/word-game/api";
import { WORD_LANGUAGES, WORD_LEVELS } from "@/lib/word-game/logic";

/** «So'z o'yini» kirish sahifasi: til (`?til=en|ru`) va daraja kartalari. */
export function WordGameSetup() {
  const t = useTranslations("wordGame");
  const router = useRouter();
  const { play } = useSound();
  const query = useSearchParams().get("til");
  const language = WORD_LANGUAGES.find((item) => item === query) ?? "en";
  const summary = useQuery(wordGameQueries.summary());

  return (
    <div
      data-game="words"
      className="font-game text-foreground mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 pt-8 pb-20 font-semibold sm:px-6"
    >
      <Link
        href={ROUTES.games}
        className="text-muted hover:text-foreground inline-flex w-fit items-center gap-2 text-sm font-bold"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {t("setup.back")}
      </Link>
      <header className="flex items-center gap-4">
        <span className="flex size-16 shrink-0 items-center justify-center rounded-[18px] bg-[var(--game)] text-white">
          <SpellCheck className="size-9" aria-hidden />
        </span>
        <div>
          <h1 className="text-[32px] leading-tight font-extrabold tracking-[-1px] sm:text-[44px]">
            {t("title")}
          </h1>
          <p className="text-muted text-base sm:text-lg">{t("sets.lead")}</p>
        </div>
      </header>

      <div
        className="grid grid-cols-2 gap-3 sm:max-w-md"
        role="group"
        aria-label={t("sets.language")}
      >
        {WORD_LANGUAGES.map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={language === item}
            data-testid={`word-lang-${item}`}
            onClick={() => {
              play("tap");
              router.replace(`${ROUTES.wordGame}?til=${item}`, { scroll: false });
            }}
            className={cn(
              "focus-visible:ring-game-indigo/50 min-h-14 rounded-[16px] border-2 px-4 text-xl font-extrabold focus-visible:ring-4 focus-visible:outline-none",
              language === item
                ? "border-[var(--game)] bg-[var(--game)] text-white"
                : "border-border bg-surface hover:border-[var(--game)]",
            )}
          >
            {t(`languages.${item}`)}
          </button>
        ))}
      </div>

      {summary.isError ? (
        <p role="alert" className="text-game-err-dark text-lg font-bold">
          {t("sets.loadError")}
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {WORD_LEVELS.map((level) => {
            const row = summary.data?.find(
              (item) => item.language === language && item.level === level,
            );
            return (
              <li key={level}>
                {summary.isPending ? (
                  <Skeleton className="h-44 rounded-[22px]" />
                ) : (
                  <Link
                    href={wordSetsPath(language, level)}
                    data-testid={`word-level-card-${level}`}
                    className="border-border bg-surface focus-visible:ring-game-indigo/50 group flex h-full flex-col gap-2 rounded-[22px] border-2 p-5 hover:border-[var(--game)] focus-visible:ring-4 focus-visible:outline-none"
                  >
                    <span className="flex items-center justify-between">
                      <span className="text-5xl font-extrabold text-[var(--game)] sm:text-6xl">
                        {level}
                      </span>
                      <ArrowRight
                        className="text-muted size-7 group-hover:text-[var(--game)]"
                        strokeWidth={2.6}
                        aria-hidden
                      />
                    </span>
                    <span className="text-xl font-extrabold">
                      {t("setup.wordsCount", { count: row?.total ?? 0 })}
                    </span>
                    <span className="text-muted text-base">
                      {t("sets.setsCount", { count: row?.sets ?? 0 })}
                    </span>
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
