"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { ArrowRight, Check, CheckCheck, TimerOff, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Sparks } from "@/components/games/AnswerFeedback";
import { formatClock, useCountdownBeep } from "@/components/games/TimeBar";
import { useSound } from "@/hooks/useSound";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { cn } from "@/lib/utils/cn";
import type { Puzzle } from "@/lib/word-game/api";
import {
  blankCount,
  composeAnswer,
  findTile,
  isAccepted,
  isLetter,
  WORD_TIMER,
} from "@/lib/word-game/logic";
import { useWordGameStore, type Outcome } from "@/stores/word-game.store";

const action =
  "game-press focus-visible:ring-game-indigo/50 inline-flex min-h-14 items-center justify-center gap-2 rounded-[18px] px-6 text-lg font-extrabold focus-visible:ring-4 focus-visible:outline-none disabled:opacity-40 sm:min-h-16 sm:px-8 sm:text-xl";
const primary = cn(action, "bg-[var(--game)] text-white [--press-deep:var(--game-deep)]");
const secondary = cn(
  action,
  "border-border bg-surface border-2 [--press-deep:var(--color-border)]",
);
/**
 * Katak o'lchami qator eni (`cqw`) va harflar soniga (`--n`) qarab: uzun so'z ham bir qatorda, oralari
 * ochiq turadi. Telefonda 2.75rem dan kichraymaydi — sig'masa ikkinchi qatorga o'tadi.
 */
const letterRow =
  "flex w-full flex-wrap justify-center gap-2 [--gap:0.5rem] sm:gap-4 sm:[--gap:1rem]";
const letterBox =
  "flex h-[calc(var(--box)*1.2)] w-[var(--box)] items-center justify-center rounded-[16px] text-[length:calc(var(--box)*0.58)] leading-none font-extrabold uppercase select-none [--box:clamp(2.75rem,calc((100cqw-(var(--n)-1)*var(--gap))/var(--n)),6rem)]";

function useCountdown(startedAt: number, seconds: number, active: boolean, onExpire: () => void) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active || !seconds) return;
    const timer = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(timer);
  }, [active, seconds]);
  const left = seconds ? Math.max(0, seconds - Math.max(0, now - startedAt) / 1000) : 0;
  useEffect(() => {
    if (active && seconds && left <= 0) onExpire();
  }, [active, seconds, left, onExpire]);
  return left;
}

/**
 * Bitta so'z: aralash harflar yoki tushib qolgan harf. Javob berilgach to'g'ri so'z, tarjima va izoh
 * ochiladi; xato javobni o'qituvchi «To'g'ri deb hisoblash» bilan qabul qilishi mumkin.
 */
export function WordRound({ item, heading }: { item: Puzzle; heading: ReactNode }) {
  const t = useTranslations("wordGame.play");
  const locale = useLocale() as Locale;
  const { play } = useSound();
  const settings = useWordGameStore((state) => state.settings)!;
  const result = useWordGameStore((state) => state.results[state.index]);
  const startedAt = useWordGameStore((state) => state.wordStartedAt);
  const last = useWordGameStore((state) => state.index + 1 >= state.items.length);
  const submit = useWordGameStore((state) => state.submit);
  const override = useWordGameStore((state) => state.override);
  const next = useWordGameStore((state) => state.next);
  const seconds = settings.timer ?? WORD_TIMER;

  const scramble = item.mode === "scramble";
  const blanks = blankCount(item.pattern);
  // Aralash harflar — bosilgan plitkalar; tushib qolgan harf — tanlangan variant.
  const [used, setUsed] = useState<number[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const done = Boolean(result);
  const root = useRef<HTMLDivElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  // `showModal` birinchi tugmani (yopish) fokuslaydi — Enter javobni tekshirishi uchun fokus ko'chiriladi.
  useEffect(() => {
    const frame = requestAnimationFrame(() => (nextButton.current ?? root.current)?.focus());
    return () => cancelAnimationFrame(frame);
  }, [done]);

  const letters = scramble ? used.map((index) => item.tiles[index]) : [...(picked ?? "")];
  const complete = letters.length === blanks;
  const answer = composeAnswer(item.pattern, letters);

  const finish = useCallback(
    (outcome: Outcome) => {
      submit(outcome);
      play(outcome === "correct" ? "okay" : "oops");
    },
    [submit, play],
  );
  const check = (text: string) => finish(isAccepted(item.accepted, text) ? "correct" : "wrong");
  const checkTyped = () => {
    if (!done && complete) check(answer);
  };
  const choice = (option: string) => {
    if (done) return;
    setPicked(option);
    check(composeAnswer(item.pattern, [...option]));
  };
  const pick = (index: number) => {
    if (done || index < 0 || used.includes(index)) return;
    play("tap");
    setUsed([...used, index]);
  };
  const back = () => {
    if (done) return;
    setUsed(used.slice(0, -1));
  };
  const advance = () => {
    play("next");
    next();
  };

  const expire = useCallback(() => finish("timeout"), [finish]);
  const left = useCountdown(startedAt, seconds, !done, expire);
  useCountdownBeep(left, 5, !done && seconds > 0);

  // Klaviatura: harflar, Backspace, Enter; variantlarda 1–4.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      // Tugma va havolalar Enter'ni o'zi qayta ishlaydi.
      const target = event.target as HTMLElement | null;
      if (event.key === "Enter") {
        if (target?.closest("button, a")) return;
        event.preventDefault();
        if (done) advance();
        else checkTyped();
      } else if (done) return;
      else if (event.key === "Backspace") back();
      else if (scramble && isLetter(event.key)) pick(findTile(item.tiles, used, event.key));
      else if (!scramble && item.options[Number(event.key) - 1]) {
        choice(item.options[Number(event.key) - 1]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const translation = getLocalized({ uz: item.translation }, locale);
  const correct = result?.outcome === "correct";
  let slot = 0;
  const row = { "--n": item.pattern.length } as CSSProperties;

  return (
    <div
      ref={root}
      tabIndex={-1}
      // Fokus faqat klaviatura uchun — global `:focus-visible` ramkasi kerak emas.
      style={{ outline: "none", boxShadow: "none" }}
      className="flex w-full flex-1 flex-col items-center text-center"
    >
      {seconds > 0 && (
        <div className="flex w-full items-center gap-4" data-testid="word-timer">
          <span
            className={cn(
              "min-w-28 rounded-[18px] px-4 py-2 text-4xl font-extrabold text-white tabular-nums sm:text-5xl",
              left <= 5 ? "bg-game-err-dark" : "bg-[var(--game)]",
            )}
          >
            {formatClock(left)}
          </span>
          <span className="bg-subtle h-5 flex-1 overflow-hidden rounded-full">
            <span
              className={cn(
                "block h-full rounded-full transition-[width] duration-200",
                left <= 5 ? "bg-game-err-dark" : "bg-[var(--game)]",
              )}
              style={{ width: `${(left / seconds) * 100}%` }}
            />
          </span>
        </div>
      )}

      <div className="[container-type:inline-size] flex w-full max-w-5xl flex-1 flex-col items-center justify-center gap-6 pt-5 sm:gap-8">
        {heading}
        {settings.translation && !done && (
          <p className="text-3xl font-extrabold sm:text-5xl" data-testid="word-help">
            {translation}
          </p>
        )}
        {item.image_url && (
          // Admin yuklagan rasm (R2/dev media) — o'lchami noma'lum, optimizatsiya kerak emas.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.image_url} alt="" className="max-h-40 rounded-[18px] sm:max-h-56" />
        )}

        <div className={letterRow} style={row} data-testid="word-slots" lang={settings.language}>
          {item.pattern.map((char, position) => {
            if (char === " ") return <span key={position} className="w-4 sm:w-6" />;
            if (char !== null) {
              return (
                <span key={position} className={cn(letterBox, "bg-subtle")}>
                  {char}
                </span>
              );
            }
            const order = slot++;
            const letter = letters[order];
            return (
              <button
                key={position}
                type="button"
                // Aralash harflarda to'ldirilgan katakni bosish harfni qaytaradi.
                disabled={done || !scramble || !letter}
                aria-label={letter ? t("removeLetter", { letter }) : t("emptySlot")}
                onClick={() => setUsed(used.filter((_, index) => index !== order))}
                className={cn(
                  letterBox,
                  "border-2 border-b-[6px] border-[var(--game)]",
                  letter ? "bg-[var(--game-soft)] text-[var(--game-ink)]" : "bg-subtle",
                )}
              >
                {letter}
              </button>
            );
          })}
        </div>

        {done ? (
          <div
            role="status"
            data-testid="word-feedback"
            data-outcome={result.outcome}
            className={cn(
              "game-anim-pop-in relative flex w-full max-w-2xl flex-col items-center gap-3 rounded-[28px] border-4 p-5 sm:p-7",
              correct ? "border-game-ok-dark bg-surface" : "border-game-err-dark bg-surface",
            )}
          >
            {correct && <Sparks />}
            <p
              className={cn(
                "flex items-center gap-2 text-2xl font-extrabold sm:text-3xl",
                correct ? "text-game-ok-dark" : "text-game-err-dark",
              )}
            >
              {correct ? (
                <Check className="size-8" strokeWidth={3} aria-hidden />
              ) : result.outcome === "timeout" ? (
                <TimerOff className="size-8" aria-hidden />
              ) : (
                <X className="size-8" strokeWidth={3} aria-hidden />
              )}
              {t(`outcomes.${result.outcome}`)}
              {result.points > 0 && <span>{t("points", { points: result.points })}</span>}
            </p>
            <p
              className="text-4xl font-extrabold break-words sm:text-6xl"
              data-testid="word-answer"
            >
              <span lang={settings.language}>{item.word}</span>
            </p>
            <p className="text-muted text-xl sm:text-2xl">{translation}</p>
            {item.hint && (
              <p className="text-muted text-base sm:text-lg" lang={settings.language}>
                {item.hint}
              </p>
            )}
            <div className="flex flex-wrap justify-center gap-3">
              {result.outcome === "wrong" && (
                <button
                  type="button"
                  className={secondary}
                  data-testid="word-override"
                  onClick={() => {
                    override();
                    play("okay");
                  }}
                >
                  <CheckCheck className="size-6" aria-hidden />
                  {t("override")}
                </button>
              )}
              <button
                ref={nextButton}
                type="button"
                className={primary}
                onClick={advance}
                data-testid="word-next"
              >
                {t(last ? "showResult" : "next")}
                <ArrowRight className="size-6" strokeWidth={2.6} aria-hidden />
              </button>
            </div>
          </div>
        ) : (
          <>
            {scramble && (
              <div
                className={letterRow}
                style={row}
                data-testid="word-tiles"
                lang={settings.language}
              >
                {item.tiles.map((letter, index) => (
                  <button
                    key={index}
                    type="button"
                    disabled={used.includes(index)}
                    onClick={() => pick(index)}
                    className={cn(
                      letterBox,
                      "game-press border-border bg-surface border-2 [--press-deep:var(--color-border)] disabled:invisible",
                    )}
                  >
                    {letter}
                  </button>
                ))}
              </div>
            )}
            {!scramble && (
              <div
                className="grid w-full max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4"
                data-testid="word-options"
                lang={settings.language}
              >
                {item.options.map((option, index) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => choice(option)}
                    className={cn(secondary, "min-h-20 text-4xl uppercase sm:min-h-28 sm:text-5xl")}
                  >
                    <span className="sr-only">{index + 1}.</span>
                    {[...option].join(" · ")}
                  </button>
                ))}
              </div>
            )}
            {scramble && (
              <button
                type="button"
                className={primary}
                onClick={checkTyped}
                disabled={!complete}
                data-testid="word-check"
              >
                <Check className="size-6" strokeWidth={3} aria-hidden />
                {t("check")}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
