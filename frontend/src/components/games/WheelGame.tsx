"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useReducedMotion } from "framer-motion";
import { useLocale, useTranslations } from "next-intl";
import { useSound } from "@/hooks/useSound";
import type { GameQuestion } from "@/lib/games/api";
import { TEAM_COLORS, type TeamColor } from "@/lib/games/config";
import { difficultyPoints } from "@/lib/games/scoring";
import { pickSector, sectorAt, spinRotation, WHEEL_SPIN_SECONDS } from "@/lib/games/wheel";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { cn } from "@/lib/utils/cn";
import { useGameStore } from "@/stores/game.store";
import { AnswerFeedback, OptionGrid, Sparks, whiteButton } from "./AnswerFeedback";
import { GameDialog } from "./GameDialog";
import { GameIcon } from "./GameIcon";
import { GameShell } from "./GameShell";
import { TeamScore, nextGainId, type ScoreGain } from "./TeamScore";
import { QuestionImage } from "./QuestionImage";
import { useQuestionRound } from "./useQuestionRound";
import { WheelDisc } from "./WheelDisc";

type Phase =
  { kind: "idle" } | { kind: "spinning"; rotation: number } | { kind: "landed"; sector: number };

/**
 * Omad charhi: sektorlar = o'yin savollari (1…N). Navbatdagi jamoa charxni aylantiradi, charx hali
 * o'ynalmagan sektorlardan biriga tushadi va shu savol Sirli quti kabi modalda ochiladi (vaqt
 * cheklovi yo'q). Bonus/×2 yo'q: to'g'ri javob qiyinlikka qarab 10 / 15 / 20 ball. Hamma sektor
 * o'ynalganda o'yin tugaydi.
 */
export function WheelGame({ title }: { title: string }) {
  const t = useTranslations("games.play");
  const { play } = useSound();
  const state = useGameStore();
  const reduced = useReducedMotion() ?? false;
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [gain, setGain] = useState<(ScoreGain & { team: number }) | null>(null);
  const finished = state.finishedAt !== null;
  const team = state.scores[state.turn];
  const total = state.questions.length;
  const played = state.played;

  useEffect(() => {
    if (phase.kind !== "spinning") return;
    // "Tik" ovozlari charxning o'zidan (`WheelDisc onTick`) — sektor chegarasi o'tganda.
    const timer = setTimeout(
      () => {
        play("land");
        setPhase({ kind: "landed", sector: sectorAt(phase.rotation, total) });
      },
      reduced ? 150 : WHEEL_SPIN_SECONDS * 1000 + 200,
    );
    return () => clearTimeout(timer);
  }, [phase, reduced, play, total]);

  /** Tugma/bosish — 5 aylanish; sudrab turtish — `from` burchakdan, kuchiga qarab 3…8 aylanish. */
  const spin = ({
    from,
    turns = 5,
    direction = 1,
  }: { from?: number; turns?: number; direction?: 1 | -1 } = {}) => {
    if (phase.kind !== "idle" || finished) return;
    const target = pickSector(total, played);
    if (target === null) return;
    setGain(null);
    const start = from ?? useGameStore.getState().rotation;
    const rotation = spinRotation(start, target, total, turns, Math.random() - 0.5, direction);
    state.spin(rotation);
    setPhase({ kind: "spinning", rotation });
  };
  const spinRef = useRef(spin);
  useEffect(() => {
    spinRef.current = spin;
  });

  // Bo'sh joyda Space — aylantirish.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== " " || (event.target as HTMLElement | null)?.closest("button, a")) return;
      event.preventDefault();
      spinRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const next = (sector: number) => {
    setPhase({ kind: "idle" });
    state.next(sector);
  };

  const landed = phase.kind === "landed" ? phase.sector : null;
  const question = landed !== null ? state.questions[landed] : undefined;
  const turnColor = TEAM_COLORS[state.turn];

  return (
    <GameShell
      game="omad-charhi"
      fullscreen={false}
      className="gap-[18px] px-4 pt-[22px] pb-4"
      header={(controls) => (
        <header className="flex items-center justify-between gap-2 px-0 min-[601px]:gap-4 min-[601px]:px-2">
          <div className="flex min-w-0 items-center gap-3.5">
            <GameIcon game="omad-charhi" className="max-[600px]:hidden" />
            <div className="min-w-0">
              <h1 className="text-xl leading-[1.1] font-extrabold tracking-[-0.5px] min-[601px]:text-[26px]">
                {title}
              </h1>
              <p className="text-muted text-[13px] max-[600px]:hidden" data-testid="wheel-progress">
                {t("wheel.progress", {
                  topic: state.topic?.title ?? "",
                  grade: state.topic?.grade ?? 0,
                  asked: Math.min(played.length + 1, total),
                  total,
                })}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 gap-2.5">{controls}</div>
        </header>
      )}
    >
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-6 min-[1101px]:grid-cols-[240px_1fr_340px]">
        <aside
          aria-label={t("scoresLabel")}
          className="flex flex-row flex-wrap gap-4 min-[1101px]:flex-col"
        >
          {state.scores.map((item, index) => (
            <TeamScore
              key={index}
              name={item.name}
              color={TEAM_COLORS[index]}
              score={item.score}
              active={index === state.turn && !finished}
              gain={gain?.team === index ? gain : null}
              className="min-w-[150px] flex-1 min-[1101px]:flex-none"
            />
          ))}
          <p className="border-border bg-surface text-muted mt-auto hidden rounded-[18px] border-2 px-4 py-3.5 text-[13px] leading-normal min-[1101px]:block">
            {t("wheel.hint")}
          </p>
        </aside>

        <section className="flex min-w-0 items-center justify-center">
          <WheelDisc
            sectorCount={total}
            played={played}
            current={landed}
            rotation={state.rotation}
            spinning={phase.kind === "spinning" && !reduced}
            canSpin={phase.kind === "idle" && !finished}
            onSpin={spin}
            onRest={(rotation) => state.spin(rotation)}
            onTick={() => play("tick")}
          />
        </section>

        <section
          data-team={turnColor}
          aria-live="polite"
          data-testid="wheel-panel"
          className="bg-surface relative flex flex-col gap-5 self-start rounded-[26px] border-2 border-[var(--team)] p-5 shadow-[0_5px_0_color-mix(in_srgb,var(--team)_35%,transparent)] min-[1101px]:p-6"
        >
          <p
            className="text-xs font-bold tracking-[0.3px] text-[var(--team)] uppercase"
            data-testid="game-turn"
          >
            {t("wheel.who", { team: team?.name ?? "" })}
          </p>
          <div className="flex flex-col gap-1.5 text-center min-[1101px]:text-left">
            <h2
              className={cn(
                "text-2xl font-extrabold",
                phase.kind === "spinning" && "text-[var(--game-ink)]",
              )}
            >
              {phase.kind === "spinning" ? t("wheel.spinning") : t("wheel.spinTitle")}
            </h2>
            <p className="text-muted text-[15px] leading-normal">{t("wheel.prompt")}</p>
          </div>
          <div className="flex flex-col gap-2.5">
            <div className="flex items-baseline justify-between text-sm font-bold">
              <span>{t("wheel.questionsTitle")}</span>
              <span className="text-muted tabular-nums" data-testid="wheel-played">
                {t("wheel.played", { played: played.length, total })}
              </span>
            </div>
            <div className="bg-subtle h-2 overflow-hidden rounded-full" aria-hidden>
              <div
                className="h-full rounded-full bg-[var(--game)] transition-[width] duration-500"
                style={{ width: `${total ? (played.length / total) * 100 : 0}%` }}
              />
            </div>
            <ol
              className="grid grid-cols-[repeat(auto-fill,minmax(40px,1fr))] gap-1.5"
              aria-label={t("wheel.questionsTitle")}
              data-testid="wheel-questions"
            >
              {state.questions.map((item, index) => {
                const done = played.includes(index);
                return (
                  <li
                    key={item.id}
                    data-played={done || undefined}
                    aria-label={t(done ? "wheel.questionDone" : "wheel.questionLeft", {
                      n: index + 1,
                    })}
                    className={cn(
                      "flex h-10 items-center justify-center rounded-[10px] text-sm font-extrabold tabular-nums",
                      done
                        ? "bg-subtle text-muted line-through"
                        : landed === index
                          ? "bg-[var(--game)] text-white"
                          : "bg-[var(--game-soft)] text-[var(--game-ink)]",
                    )}
                  >
                    {index + 1}
                  </li>
                );
              })}
            </ol>
          </div>
        </section>
      </div>
      {landed !== null && question && (
        <WheelQuestion
          key={landed}
          question={question}
          sector={landed}
          points={difficultyPoints(question.difficulty)}
          last={played.length + 1 >= total}
          teamName={team?.name ?? ""}
          teamColor={turnColor}
          onResolved={(correct, ms) => {
            const points = difficultyPoints(question.difficulty);
            state.answer(correct, points);
            if (correct) state.noteFastest(state.turn, ms);
            play(correct ? "correct" : "wrong");
            setGain({ team: state.turn, id: nextGainId(), points: correct ? points : 0 });
          }}
          onNext={() => next(landed)}
        />
      )}
    </GameShell>
  );
}

/**
 * Charx natijasi oynasi — Sirli quti savoli bilan bir xil: banner ostida (ovoz va chiqish ishlaydi),
 * tepada o'yin rangidagi chiziq (jamoa, sektor va ball), ostida jamoa rangidagi 5px chiziq.
 * Javobdan keyin Esc — keyingi navbat.
 */
function WheelCard({
  titleId,
  teamName,
  teamColor,
  chips,
  onEscape,
  children,
}: {
  titleId: string;
  teamName: string;
  teamColor: TeamColor;
  chips?: ReactNode;
  onEscape?: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!onEscape) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onEscape();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onEscape]);

  return (
    <GameDialog fullscreen labelledBy={titleId} className="rounded-[24px]" testId="wheel-dialog">
      <div className="relative flex min-h-[84px] flex-none items-center justify-center gap-2 bg-[var(--game)] px-4 pt-3 pb-4 min-[721px]:px-[18px]">
        <span
          data-team={teamColor}
          className="absolute top-1/2 left-[18px] hidden -translate-y-1/2 items-center gap-2 rounded-full bg-white/15 px-3.5 py-1.5 text-[15px] font-bold text-white min-[901px]:flex"
        >
          <i aria-hidden className="size-3 rounded-full bg-[var(--team)]" />
          {teamName}
        </span>
        <div className="game-anim-pop-in flex flex-wrap justify-center gap-2 [animation-duration:.4s]">
          {chips}
        </div>
        <i
          aria-hidden
          data-team={teamColor}
          className="absolute bottom-0 left-0 h-[5px] w-full bg-[var(--team)]"
        />
      </div>
      {children}
    </GameDialog>
  );
}

function WheelQuestion({
  question,
  sector,
  points,
  last,
  teamName,
  teamColor,
  onResolved,
  onNext,
}: {
  question: GameQuestion;
  sector: number;
  points: number;
  last: boolean;
  teamName: string;
  teamColor: TeamColor;
  onResolved: (correct: boolean, ms: number) => void;
  onNext: () => void;
}) {
  const t = useTranslations("games.play");
  const locale = useLocale() as Locale;
  const titleId = useId();
  const round = useQuestionRound({ question, onResolved });
  const nextRef = useRef<HTMLButtonElement>(null);
  const answered = round.outcome !== null;
  useEffect(() => {
    if (answered) nextRef.current?.focus();
  }, [answered]);
  const correct = round.outcome?.correct === true;

  return (
    <WheelCard
      titleId={titleId}
      teamName={teamName}
      teamColor={teamColor}
      onEscape={answered ? onNext : undefined}
      chips={
        <>
          <span
            className="rounded-full bg-white px-3.5 py-1.5 text-[15px] font-bold text-[var(--game-ink)]"
            data-testid="wheel-sector"
          >
            {t("wheel.sector", { label: sector + 1 })}
          </span>
          <span
            className="border-game-gold-ring bg-game-gold-soft text-game-gold-ink rounded-full border px-3.5 py-1.5 text-[15px] font-bold"
            data-testid="wheel-points"
          >
            {t("wheel.points", { points })}
          </span>
        </>
      }
    >
      {correct && <Sparks />}
      <div
        className="mx-auto flex w-full max-w-[1500px] flex-1 flex-col justify-center gap-[clamp(18px,3vh,36px)] p-[18px] min-[721px]:px-10 min-[721px]:py-8"
        data-testid="wheel-question"
      >
        {question.image && <QuestionImage src={question.image} className="max-h-[34vh]" />}
        <h2
          id={titleId}
          className="text-center text-[clamp(28px,3.8vw,56px)] leading-[1.2] font-bold text-balance"
        >
          {getLocalized(question.text, locale)}
        </h2>
        <OptionGrid question={question} round={round} large />
        {round.outcome ? (
          <AnswerFeedback
            outcome={round.outcome}
            question={question}
            correctIndex={round.correctIndex}
            points={points}
          >
            <button
              ref={nextRef}
              type="button"
              onClick={onNext}
              className={whiteButton}
              data-testid="game-next"
            >
              {last ? t("finish") : t("next")}
            </button>
          </AnswerFeedback>
        ) : (
          round.error && (
            <p role="alert" className="text-game-err-dark text-center text-lg font-semibold">
              {t("checkError")}
            </p>
          )
        )}
      </div>
    </WheelCard>
  );
}
