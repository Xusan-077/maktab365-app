"use client";

import { useEffect, useState } from "react";
import { Check, RotateCcw, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Sparks } from "@/components/games/AnswerFeedback";
import { GAME_IDS, GAME_KEYS, type GameId } from "@/lib/games/config";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { ROUTES } from "@/lib/utils/routes";

/** Namuna savollar (`home.play.questions.<id>`): i18n'da `a` — to'g'ri javob, ekranda `order` bo'yicha. */
const QUESTIONS = [
  { id: "fraction", order: ["b", "a", "d", "c"] },
  { id: "photosynthesis", order: ["c", "d", "a", "b"] },
  { id: "speed", order: ["a", "c", "b", "d"] },
  { id: "water", order: ["d", "b", "c", "a"] },
  { id: "year", order: ["c", "a", "b", "d"] },
  { id: "timur", order: ["b", "d", "a", "c"] },
] as const;

/** Qiyinlikka qarab ball (o'yinlardagi kabi 10/15/20). */
const POINTS = [10, 15, 20, 10, 15, 20] as const;
const LETTERS = ["A", "B", "C", "D"] as const;
/** Avtomatik aylanish: har o'yin shuncha turadi (tabdagi chiziq — qolgan vaqt). */
const AUTO_MS = 4500;

type Answer = { chosen: string; correct: boolean } | null;

/**
 * Hero'dagi jonli namuna: o'yin turini tanlab, darslik mavzusidan bitta savolga javob berish.
 * Backend'siz — savollar i18n'da; to'liq o'yin `/games` da.
 * O'zi 3 o'yin (va savollar) bo'ylab aylanadi; sichqoncha/fokus ustida yoki javobdan keyin to'xtaydi,
 * tabni qo'lda tanlash aylanishni butunlay o'chiradi; reduced-motion'da aylanmaydi.
 */
export function HeroPlayground() {
  const t = useTranslations("home.play");
  const tg = useTranslations("games.list");
  const [game, setGame] = useState<GameId>("sirli-quti");
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState<Answer>(null);
  const [score, setScore] = useState(0);
  const [round, setRound] = useState(0);
  const [auto, setAuto] = useState(true);
  const [paused, setPaused] = useState(false);
  const [cycle, setCycle] = useState(0);
  const playing = auto && !paused && answer === null;

  useEffect(() => {
    // Reduced-motion: o'zi aylanmaydi (chiziq ham CSS'da yashirin).
    if (!playing || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setTimeout(() => {
      setGame((current) => GAME_IDS[(GAME_IDS.indexOf(current) + 1) % GAME_IDS.length]);
      setIndex((value) => (value + 1) % QUESTIONS.length);
      setCycle((value) => value + 1);
    }, AUTO_MS);
    return () => clearTimeout(timer);
  }, [playing, cycle]);

  const key = GAME_KEYS[game];
  const question = QUESTIONS[index];
  const points = POINTS[index];
  const q = (path: string) => t(`questions.${question.id}.${path}`);

  const choose = (option: string) => {
    if (answer) return;
    const correct = option === "a";
    setAnswer({ chosen: option, correct });
    if (correct) setScore((value) => value + points);
    setRound((value) => value + 1);
  };

  const next = () => {
    setAnswer(null);
    setIndex((value) => (value + 1) % QUESTIONS.length);
  };

  const pickGame = (id: GameId) => {
    setAuto(false);
    setGame(id);
    setAnswer(null);
    setScore(0);
  };

  return (
    <div
      data-game={key}
      data-testid="hero-playground"
      data-autoplay={playing || undefined}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
      }}
      className="bg-surface relative flex w-full max-w-[30rem] min-w-0 flex-[1_1_26rem] flex-col overflow-hidden rounded-[1.75rem] border-2 border-[var(--game-ring)] shadow-[0_8px_0_var(--game-ring)] transition-[border-color,box-shadow] duration-300 lg:-rotate-1"
    >
      <div
        role="tablist"
        aria-label={t("tabsLabel")}
        className="border-border grid grid-cols-3 gap-1 border-b p-1.5"
      >
        {GAME_IDS.map((id) => {
          const active = id === game;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              data-game={GAME_KEYS[id]}
              onClick={() => pickGame(id)}
              className={cn(
                "font-game relative flex min-w-0 flex-col items-center gap-1 overflow-hidden rounded-[1.1rem] px-1 py-2 text-[0.8125rem] leading-tight font-extrabold transition-colors sm:flex-row sm:gap-2 sm:px-2.5 sm:text-left",
                "focus-visible:ring-4 focus-visible:ring-[var(--game-ring)] focus-visible:outline-none",
                active
                  ? "bg-[var(--game-soft)] text-[var(--game-ink)]"
                  : "text-muted hover:text-foreground hover:bg-[var(--game-soft)]/60",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- siqilgan WebP, bezak */}
              <img
                src={`/games/covers/${id}.webp`}
                alt=""
                aria-hidden
                draggable={false}
                className="h-8 w-9 shrink-0 object-contain"
              />
              <span className="min-w-0 truncate">{tg(`${GAME_KEYS[id]}.name`)}</span>
              {active && playing && (
                <span
                  key={cycle}
                  aria-hidden
                  style={{ animationDuration: `${AUTO_MS}ms` }}
                  className="hero-tab-progress absolute inset-x-3 bottom-1 h-[3px] origin-left rounded-full bg-[var(--game)]"
                />
              )}
            </button>
          );
        })}
      </div>

      <div className="relative flex h-36 items-center justify-center bg-[var(--game-soft)] px-6 py-3 sm:h-44">
        {/* eslint-disable-next-line @next/next/no-img-element -- siqilgan WebP, bezak */}
        <img
          key={`${game}-${round}-${cycle}`}
          src={`/games/covers/${game}.webp`}
          alt=""
          aria-hidden
          draggable={false}
          className={cn(
            "h-full max-w-full object-contain drop-shadow-[0_8px_12px_rgb(0_0_0/0.14)] select-none",
            answer?.correct && "game-anim-pop [animation-duration:.5s]",
            answer && !answer.correct && "game-anim-shake",
            !answer && cycle > 0 && "game-anim-pop-in [animation-duration:.45s]",
          )}
        />
        {answer?.correct && <Sparks key={round} />}
        <span
          className="font-game bg-surface absolute top-3 right-3 rounded-full px-3 py-1 text-sm font-extrabold text-[var(--game-ink)] tabular-nums shadow-[0_2px_0_var(--game-ring)]"
          aria-live="polite"
        >
          {t("score", { points: score })}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-4 p-5 sm:p-6">
        <div className="flex flex-wrap gap-1.5 text-xs font-bold">
          <span className="rounded-full bg-[var(--game-soft)] px-2.5 py-1 text-[var(--game-ink)]">
            {t("grade", { grade: Number(q("grade")) })}
          </span>
          <span className="bg-subtle text-muted rounded-full px-2.5 py-1">{q("subject")}</span>
          <span className="bg-subtle text-muted rounded-full px-2.5 py-1">
            {t("points", { points })}
          </span>
        </div>

        <p
          id="hero-play-question"
          className="font-game text-foreground text-lg leading-snug font-extrabold text-balance sm:text-xl"
        >
          {q("text")}
        </p>

        <div role="group" aria-labelledby="hero-play-question" className="grid grid-cols-2 gap-2">
          {question.order.map((option, position) => {
            const isCorrect = option === "a";
            const chosen = answer?.chosen === option;
            const reveal = answer !== null && (isCorrect || chosen);
            return (
              <button
                key={`${question.id}-${option}`}
                type="button"
                onClick={() => choose(option)}
                aria-disabled={answer !== null}
                className={cn(
                  "font-game flex min-h-12 items-center gap-2.5 rounded-2xl border-2 px-3 py-2 text-left text-[0.9375rem] font-bold transition-[transform,background-color,border-color] duration-150",
                  "focus-visible:ring-4 focus-visible:ring-[var(--game-ring)] focus-visible:outline-none",
                  !answer &&
                    "border-border bg-surface hover:-translate-y-0.5 hover:border-[var(--game)] active:translate-y-0",
                  answer && !reveal && "border-border text-muted opacity-60",
                  reveal && isCorrect && "border-game-ok-ring bg-game-ok-soft text-game-ok-dark",
                  reveal &&
                    !isCorrect &&
                    "border-game-err-ring bg-game-bad-soft text-game-err-dark",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold",
                    reveal ? "bg-surface/70" : "bg-[var(--game-soft)] text-[var(--game-ink)]",
                  )}
                >
                  {reveal ? (
                    isCorrect ? (
                      <Check className="size-4" strokeWidth={3} />
                    ) : (
                      <X className="size-4" strokeWidth={3} />
                    )
                  ) : (
                    LETTERS[position]
                  )}
                </span>
                <span className="min-w-0">{q(`options.${option}`)}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-auto flex min-h-11 flex-wrap items-center justify-between gap-3">
          <p role="status" className="text-sm font-bold">
            {answer &&
              (answer.correct ? (
                <span className="text-game-ok-dark">{t("correct", { points })}</span>
              ) : (
                <span className="text-game-err-dark">{t("wrong", { answer: q("options.a") })}</span>
              ))}
          </p>
          {answer ? (
            <button
              type="button"
              onClick={next}
              autoFocus
              className="font-game inline-flex h-11 items-center gap-2 rounded-xl bg-[var(--game)] px-4 text-sm font-extrabold text-white shadow-[0_4px_0_var(--game-deep)] transition-transform focus-visible:ring-4 focus-visible:ring-[var(--game-ring)] focus-visible:outline-none active:translate-y-0.5 active:shadow-[0_2px_0_var(--game-deep)]"
            >
              <RotateCcw className="size-4" strokeWidth={2.6} aria-hidden />
              {t("next")}
            </button>
          ) : (
            <Link
              href={ROUTES.games}
              className="text-sm font-bold text-[var(--game-ink)] underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none"
            >
              {t("openGames")}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
