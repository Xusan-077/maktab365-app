"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { useTranslations } from "next-intl";
import { useSound } from "@/hooks/useSound";
import { TEAM_COLORS } from "@/lib/games/config";
import { difficultyPoints } from "@/lib/games/scoring";
import {
  pickSector,
  remainingQuestions,
  sectorAngle,
  sectorAt,
  sectorColors,
  spinRotation,
  WHEEL_SPIN_SECONDS,
} from "@/lib/games/wheel";
import { cn } from "@/lib/utils/cn";
import { useGameStore } from "@/stores/game.store";
import { GameShell } from "./GameShell";
import { QuestionModal } from "./QuestionCard";
import { ScoreBanner, type Gains } from "./ScoreBanner";
import { nextGainId } from "./TeamScore";
import { WheelDisc } from "./WheelDisc";

type Phase =
  | { kind: "idle" }
  | { kind: "spinning"; rotation: number }
  /** `slot` — charxdagi sektor o'rni, `question` — savol indeksi. */
  | { kind: "landed"; slot: number; question: number };

/** Charxdan tushib ketayotgan bo'lak shuncha ko'rinadi (`game-anim-sector-drop`). */
const DROP_MS = 1200;

/**
 * Omad charhi: sektorlar = hali o'ynalmagan savollar. Navbatdagi jamoa charxni aylantiradi, tushgan
 * savol Sirli qutidagi bilan bir xil oynada ochiladi (vaqt cheklovi yo'q); javobdan keyin bu sektor
 * charxdan tushib ketadi va charx qolganlarga bo'linadi. Bonus/×2 yo'q: to'g'ri javob qiyinlikka
 * qarab 10 / 15 / 20 ball. Charxda savol qolmaganda o'yin tugaydi.
 */
export function WheelGame({ title }: { title: string }) {
  const t = useTranslations("games.play");
  const { play } = useSound();
  const state = useGameStore();
  const reduced = useReducedMotion() ?? false;
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [gains, setGains] = useState<Gains | null>(null);
  const [dropped, setDropped] = useState<{
    id: number;
    label: number;
    color: number;
    size: number;
  } | null>(null);
  const finished = state.finishedAt !== null;
  const team = state.scores[state.turn];
  const total = state.questions.length;
  const played = state.played;
  const remaining = useMemo(() => remainingQuestions(total, played), [total, played]);

  useEffect(() => {
    if (!dropped) return;
    const timer = setTimeout(() => setDropped(null), DROP_MS);
    return () => clearTimeout(timer);
  }, [dropped]);

  useEffect(() => {
    if (phase.kind !== "spinning") return;
    // "Tik" ovozlari charxning o'zidan (`WheelDisc onTick`) — sektor chegarasi o'tganda.
    const timer = setTimeout(
      () => {
        play("land");
        const slot = sectorAt(phase.rotation, remaining.length);
        setPhase({ kind: "landed", slot, question: remaining[slot] });
      },
      reduced ? 150 : WHEEL_SPIN_SECONDS * 1000 + 200,
    );
    return () => clearTimeout(timer);
  }, [phase, reduced, play, remaining]);

  /** Tugma/bosish — 5 aylanish; sudrab turtish — `from` burchakdan, kuchiga qarab 3…8 aylanish. */
  const spin = ({
    from,
    turns = 5,
    direction = 1,
  }: { from?: number; turns?: number; direction?: 1 | -1 } = {}) => {
    if (phase.kind !== "idle" || finished) return;
    const target = pickSector(remaining.length, []);
    if (target === null) return;
    setGains(null);
    const start = from ?? useGameStore.getState().rotation;
    const rotation = spinRotation(
      start,
      target,
      remaining.length,
      turns,
      Math.random() - 0.5,
      direction,
    );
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

  /** Javobdan keyin: sektor charxdan tushib ketadi, navbat almashadi. */
  const next = (slot: number, index: number) => {
    setDropped({
      id: Date.now(),
      label: index + 1,
      color: sectorColors(remaining.length)[slot] ?? 1,
      size: sectorAngle(remaining.length),
    });
    setPhase({ kind: "idle" });
    state.next(index);
  };

  const landed = phase.kind === "landed" ? phase : null;
  const question = landed ? state.questions[landed.question] : undefined;
  const turnColor = TEAM_COLORS[state.turn];

  return (
    <GameShell
      game="omad-charhi"
      className="game-box-type"
      header={
        <ScoreBanner
          gains={gains}
          finished={finished}
          hint={t("wheel.spinTitle")}
          counter={t("wheel.played", { played: played.length, total })}
          counterTestId="wheel-counter"
        />
      }
    >
      <h1 className="sr-only">{title}</h1>
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-6 p-4 min-[1101px]:grid-cols-[1fr_340px] min-[1101px]:px-6 min-[1101px]:pb-6">
        <section className="flex min-w-0 items-center justify-center">
          <WheelDisc
            labels={remaining.map((index) => index + 1)}
            dropped={dropped}
            current={landed?.slot ?? null}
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
          <div className="flex flex-col gap-1">
            <p className="text-xs font-bold tracking-[0.3px] text-[var(--team)] uppercase">
              {t("wheel.who", { team: team?.name ?? "" })}
            </p>
            <p className="text-muted text-[13px]" data-testid="wheel-progress">
              {t("wheel.progress", {
                topic: state.topic?.title ?? "",
                grade: state.topic?.grade ?? 0,
                asked: Math.min(played.length + 1, total),
                total,
              })}
            </p>
          </div>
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
                        : landed?.question === index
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
          <p className="text-muted border-border border-t pt-4 text-[13px] leading-normal">
            {t("wheel.hint")}
          </p>
        </section>
      </div>
      {landed && question && (
        <QuestionModal
          kind="wheel"
          key={landed.question}
          number={landed.question + 1}
          numberLabel={t("wheel.questionLabel")}
          question={question}
          points={difficultyPoints(question.difficulty)}
          continueLabel={played.length + 1 >= total ? t("finish") : t("next")}
          teamName={team?.name ?? ""}
          teamColor={turnColor}
          onResolved={(correct, ms) => {
            const points = difficultyPoints(question.difficulty);
            state.answer(correct, points);
            if (correct) state.noteFastest(state.turn, ms);
            play(correct ? "correct" : "wrong");
            setGains({
              id: nextGainId(),
              list: [{ team: state.turn, points: correct ? points : 0 }],
            });
          }}
          onCancel={() => setPhase({ kind: "idle" })}
          onContinue={() => next(landed.slot, landed.question)}
        />
      )}
    </GameShell>
  );
}
