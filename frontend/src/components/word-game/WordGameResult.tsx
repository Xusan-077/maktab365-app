"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Check, RotateCcw, Settings2, Trophy, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Confetti } from "@/components/games/Confetti";
import { useSound } from "@/hooks/useSound";
import { rankTeams, winners } from "@/lib/games/scoring";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { wordReturnPath } from "@/lib/utils/routes";
import { getWordGameApi, wordGameQueries } from "@/lib/word-game/api";
import { WORD_TEAM_COLORS } from "@/lib/word-game/logic";
import { useWordGameStore } from "@/stores/word-game.store";
import { leaveFullscreen } from "./fullscreen";

const action =
  "game-press focus-visible:ring-game-indigo/50 inline-flex min-h-14 items-center justify-center gap-2 rounded-[18px] px-8 text-lg font-extrabold focus-visible:ring-4 focus-visible:outline-none disabled:opacity-60";

/** Natija: ball, jamoalar reytingi va barcha so'zlar ro'yxati. */
export function WordGameResult() {
  const t = useTranslations("wordGame.result");
  const locale = useLocale() as Locale;
  const { play } = useSound();
  const { settings, items, teams, results, start } = useWordGameStore();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => play("tada"), [play]);

  const bySets = settings?.sets;
  const sets = useQuery({
    ...wordGameQueries.sets(settings?.language ?? "en", settings?.levels[0] ?? "A1"),
    enabled: Boolean(bySets),
  });
  const nextSet = bySets && sets.data?.find((item) => item.number === Math.max(...bySets) + 1);

  if (!settings) return null;
  const solo = teams.length === 1;
  const ranked = rankTeams(teams);
  const won = winners(teams);
  const total = teams.reduce((sum, team) => sum + team.score, 0);
  const correct = teams.reduce((sum, team) => sum + team.correct, 0);

  const replay = async (config = settings) => {
    setPending(true);
    setFailed(false);
    try {
      const next = await getWordGameApi().round(config);
      if (!next.length) return setFailed(true);
      start(config, next);
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="flex w-full max-w-4xl flex-col items-center gap-6" data-testid="word-result">
      <Confetti />
      <h1 className="text-center text-[clamp(30px,5vw,56px)] font-extrabold tracking-[-1px]">
        {solo || won.length === 0
          ? t("title")
          : won.length > 1
            ? t("draw")
            : t("winner", { team: ranked[0].name })}
      </h1>
      <div className="flex flex-col items-center">
        <span className="text-7xl font-extrabold text-[var(--game)] tabular-nums sm:text-8xl">
          {total}
        </span>
        <span className="text-muted text-lg">
          {t("summary", { correct, total: results.length })}
        </span>
      </div>

      {!solo && (
        <ol
          className="flex w-full flex-col gap-3"
          aria-label={t("ranking")}
          data-testid="word-ranking"
        >
          {ranked.map((team) => (
            <li
              key={team.index}
              data-team={WORD_TEAM_COLORS[team.index]}
              className="bg-surface flex items-center gap-4 rounded-[20px] border-[3px] border-[var(--team)] px-4 py-3 sm:px-6"
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[var(--team)] text-xl font-extrabold text-white">
                {team.place === 1 && won.length > 0 ? (
                  <Trophy className="size-6" aria-hidden />
                ) : (
                  team.place
                )}
              </span>
              <b className="min-w-0 flex-1 truncate text-xl sm:text-2xl">{team.name}</b>
              <span className="text-muted text-sm sm:text-base">
                {t("teamCorrect", { correct: team.correct, total: team.total })}
              </span>
              <span className="text-3xl font-extrabold tabular-nums">{team.score}</span>
            </li>
          ))}
        </ol>
      )}

      <section className="bg-surface border-border w-full rounded-[24px] border p-3 sm:p-5">
        <h2 className="mb-3 px-2 text-xl font-extrabold">{t("words")}</h2>
        <ul className="divide-border divide-y" data-testid="word-list">
          {results.map((result, index) => {
            const item = items[index];
            const ok = result.outcome === "correct";
            return (
              <li
                key={item.id}
                data-outcome={result.outcome}
                className="flex items-center gap-3 px-2 py-2.5"
              >
                <span
                  className={cn(
                    "flex size-9 shrink-0 items-center justify-center rounded-full text-white",
                    ok ? "bg-game-ok-dark" : "bg-game-err-dark",
                  )}
                >
                  {ok ? (
                    <Check className="size-5" strokeWidth={3} aria-hidden />
                  ) : (
                    <X className="size-5" strokeWidth={3} aria-hidden />
                  )}
                  <span className="sr-only">{t(ok ? "right" : "wrong")}</span>
                </span>
                <div className="grid min-w-0 flex-1 gap-x-4 sm:grid-cols-2">
                  <b className="text-lg break-words sm:text-xl" lang={settings.language}>
                    {item.word}
                  </b>
                  <span className="text-muted text-lg break-words">
                    {getLocalized({ uz: item.translation }, locale)}
                  </span>
                </div>
                {!solo && (
                  <span
                    data-team={WORD_TEAM_COLORS[result.team]}
                    title={teams[result.team].name}
                    className="size-4 shrink-0 rounded-full bg-[var(--team)]"
                  />
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {failed && (
        <p role="alert" className="text-game-err-dark font-bold">
          {t("replayError")}
        </p>
      )}
      <div className="flex flex-wrap justify-center gap-3">
        {nextSet && (
          <button
            type="button"
            onClick={() => void replay({ ...settings, sets: [nextSet.number] })}
            disabled={pending}
            data-testid="word-next-set"
            className={cn(action, "bg-[var(--game)] text-white [--press-deep:var(--game-deep)]")}
          >
            {t("nextSet")}
            <ArrowRight className="size-5" strokeWidth={2.6} aria-hidden />
          </button>
        )}
        <button
          type="button"
          onClick={() => void replay()}
          disabled={pending}
          data-testid="word-replay"
          className={cn(action, "bg-[var(--game)] text-white [--press-deep:var(--game-deep)]")}
        >
          <RotateCcw className="size-5" strokeWidth={2.6} aria-hidden />
          {t("playAgain")}
        </button>
        <Link
          href={wordReturnPath(settings)}
          onClick={leaveFullscreen}
          data-testid="word-settings"
          className={cn(
            action,
            "border-border bg-surface border-2 [--press-deep:var(--color-border)]",
          )}
        >
          <Settings2 className="size-5" aria-hidden />
          {t(settings.sets ? "toSets" : "settings")}
        </Link>
      </div>
    </div>
  );
}
