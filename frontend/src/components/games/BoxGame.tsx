"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  ArrowLeftRight,
  Banana,
  Bomb,
  Check,
  CloudLightning,
  Gem,
  Gift,
  HandHeart,
  Magnet,
  PackageOpen,
  Rocket,
  X,
  type LucideIcon,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSound } from "@/hooks/useSound";
import type { GameQuestion } from "@/lib/games/api";
import { allOpened, isPowerBox, openedCount, type BoxCell } from "@/lib/games/box";
import { TEAM_COLORS, type TeamColor } from "@/lib/games/config";
import {
  isGoodPower,
  pickPower,
  POWER_AMOUNTS,
  powerNeedsAmount,
  powerNeedsTarget,
  powerTargets,
  scoreDiffs,
  type PowerChoice,
  type PowerId,
} from "@/lib/games/power-ups";
import { difficultyPoints, type TeamResult } from "@/lib/games/scoring";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { gameResultPath } from "@/lib/utils/routes";
import { useGameStore } from "@/stores/game.store";
import { AnswerFeedback, OptionGrid, primaryButton, Sparks, whiteButton } from "./AnswerFeedback";
import { Confetti } from "./Confetti";
import { GameDialog } from "./GameDialog";
import { GameShell } from "./GameShell";
import { ScoreNumber, nextGainId } from "./TeamScore";
import { QuestionImage } from "./QuestionImage";
import { useQuestionRound } from "./useQuestionRound";

/**
 * To'r doim bitta ekranga sig'adi: ustunlar soni qutilar soniga qarab (24 tada keng ekranda 6×4),
 * qatorlar qolgan balandlikni teng bo'ladi; quti ichidagi raqam katakning o'lchamidan (`cq*`).
 */
const boardColumns = (count: number, wide: boolean) => (wide && count > 16 ? 6 : 4);
/** Quti hover'da ozgina qiyshayadi (har biri o'z burchagida). */
const TILTS = ["-2deg", "1.5deg", "-1deg", "2deg", "1deg", "-1.5deg"];
/** Yopilgan qutining oltin kartochkasi shuncha ko'rinadi (`game-anim-tile-flash`). */
const FLASH_MS = 1600;
/** Karta ovozi quti ochilish "vuush"idan keyin. */
const POWER_SOUND_DELAY_MS = 260;

const POWER_ICONS: Record<PowerId, LucideIcon> = {
  treasure: Gem,
  gift: Gift,
  rocket: Rocket,
  storm: CloudLightning,
  magnet: Magnet,
  bomb: Bomb,
  banana: Banana,
  swap: ArrowLeftRight,
  heart: HandHeart,
  empty: PackageOpen,
};

/** Karta rasmi (`public/games/powers/<id>.webp`); yuklanmasa — lucide belgisi. */
function PowerArt({ power, className }: { power: PowerId; className?: string }) {
  const [failed, setFailed] = useState(false);
  const Icon = POWER_ICONS[power];
  if (failed) return <Icon aria-hidden className={className} strokeWidth={2} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- tayyor siqilgan WebP (512px), optimizatsiya shart emas
    <img
      src={`/games/powers/${power}.webp`}
      alt=""
      aria-hidden
      draggable={false}
      onError={() => setFailed(true)}
      className={cn("object-contain select-none", className)}
    />
  );
}

/** Bir hodisada bir nechta jamoa bali o'zgarishi mumkin (bo'ron, almashuv). */
interface Gains {
  id: number;
  list: { team: number; points: number }[];
}

interface Flash {
  cell: number;
  /** Savol: olingan ball; karta: uning belgisi. */
  points: number | null;
  power?: PowerId;
}

/**
 * Sirli quti: raqamli qutilar to'ri. Savolli quti — bitta savol, to'g'ri javob qiyinlikka qarab
 * 10 / 15 / 20 ball. Maxsus quti (savolsiz) — bonus yoki jarima kartasi (`lib/games/power-ups.ts`),
 * u ochilgan paytda tanlanadi. Har qutidan keyin navbat keyingi jamoaga. Javobsiz yopilgan savolli
 * quti sarflanmaydi. Hamma quti ochilsa "O'yin tugadi" oynasi.
 */
export function BoxGame() {
  const t = useTranslations("games.play");
  const sound = useSound();
  const state = useGameStore();
  const [openCell, setOpenCell] = useState<number | null>(null);
  const [flash, setFlash] = useState<Flash | null>(null);
  const [gains, setGains] = useState<Gains | null>(null);
  const earned = useRef(0);
  const team = state.scores[state.turn];
  const finished = state.finishedAt !== null;

  // Sahifa yangilanganda oxirgi quti ochilgan, lekin o'yin yopilmagan bo'lsa.
  useEffect(() => {
    if (!finished && openCell === null && allOpened(state.boxes)) useGameStore.getState().next();
  }, [finished, openCell, state.boxes]);

  useEffect(() => {
    if (!flash) return;
    const timer = window.setTimeout(() => setFlash(null), FLASH_MS);
    return () => window.clearTimeout(timer);
  }, [flash]);

  const open = (index: number, box: BoxCell) => {
    if (box.result !== null || openCell !== null || finished) return;
    sound.play("reveal");
    if (isPowerBox(box) && !box.power) {
      const store = useGameStore.getState();
      store.revealPower(index, pickPower(store.scores, store.turn));
    }
    earned.current = 0;
    setGains(null);
    setFlash(null);
    setOpenCell(index);
  };

  const closeQuestion = (index: number) => {
    setOpenCell(null);
    setFlash({ cell: index, points: earned.current });
    setGains({ id: nextGainId(), list: [{ team: state.turn, points: earned.current }] });
    sound.play("next");
    state.next();
  };

  const applyPower = (index: number, power: PowerId, choice: PowerChoice) => {
    const before = useGameStore.getState().scores;
    state.applyBoxPower(index, choice);
    const diffs = scoreDiffs(before, useGameStore.getState().scores);
    setOpenCell(null);
    setFlash({ cell: index, points: null, power });
    setGains({ id: nextGainId(), list: diffs });
    sound.play("next");
    state.next();
  };

  const box = openCell !== null ? state.boxes[openCell] : undefined;
  const question = box && box.question !== null ? state.questions[box.question] : undefined;
  const teamColor = TEAM_COLORS[state.turn];

  return (
    <GameShell
      game="sirli-quti"
      variant="round"
      className="bg-surface game-box-type h-dvh overflow-hidden"
      header={(controls) => <BoxBanner controls={controls} gains={gains} finished={finished} />}
    >
      <main
        style={
          {
            "--cols": boardColumns(state.boxes.length, false),
            "--rows": Math.ceil(state.boxes.length / boardColumns(state.boxes.length, false)),
            "--cols-wide": boardColumns(state.boxes.length, true),
            "--rows-wide": Math.ceil(state.boxes.length / boardColumns(state.boxes.length, true)),
          } as CSSProperties
        }
        className="grid min-h-0 flex-1 grid-cols-[repeat(var(--cols),minmax(0,1fr))] grid-rows-[repeat(var(--rows),minmax(0,1fr))] gap-2 p-2.5 min-[721px]:grid-cols-[repeat(var(--cols-wide),minmax(0,1fr))] min-[721px]:grid-rows-[repeat(var(--rows-wide),minmax(0,1fr))] min-[721px]:gap-2.5 min-[721px]:p-4"
        aria-label={t("box.board")}
        data-testid="box-board"
      >
        {state.boxes.map((cell, index) => (
          <BoxTile
            key={index}
            number={index + 1}
            box={cell}
            tone={
              (Math.floor(index / boardColumns(state.boxes.length, true)) +
                (index % boardColumns(state.boxes.length, true))) %
                2 ===
              0
                ? "a"
                : "b"
            }
            tilt={TILTS[index % TILTS.length]}
            flash={flash?.cell === index ? flash : null}
            disabled={openCell !== null || finished}
            onOpen={() => open(index, cell)}
          />
        ))}
      </main>
      {openCell !== null && team && question && (
        <BoxQuestion
          key={openCell}
          number={openCell + 1}
          question={question}
          points={difficultyPoints(question.difficulty)}
          teamName={team.name}
          teamColor={teamColor}
          onResolved={(correct, ms) => {
            const points = difficultyPoints(question.difficulty);
            state.answer(correct, points);
            if (correct) state.noteFastest(state.turn, ms);
            state.openBox(openCell, correct ? "correct" : "wrong");
            sound.play(correct ? "okay" : "oops");
            earned.current = correct ? points : 0;
          }}
          onCancel={() => setOpenCell(null)}
          onContinue={() => closeQuestion(openCell)}
        />
      )}
      {openCell !== null && team && box?.power && (
        <BoxPower
          key={openCell}
          number={openCell + 1}
          power={box.power}
          scores={state.scores}
          turn={state.turn}
          teamColor={teamColor}
          onApply={(choice) => applyPower(openCell, box.power!, choice)}
        />
      )}
      {finished && <BoxEnd />}
    </GameShell>
  );
}

function BoxBanner({
  controls,
  gains,
  finished,
}: {
  controls: ReactNode;
  gains: Gains | null;
  finished: boolean;
}) {
  const t = useTranslations("games.play");
  const { scores, turn, boxes } = useGameStore();
  const active = scores[turn];
  const counter = t("box.counter", { opened: openedCount(boxes), total: boxes.length });

  return (
    <header className="bg-game-banner sticky top-0 z-10 flex h-[110px] flex-none items-center justify-center pt-[22px] min-[721px]:h-[130px] min-[721px]:pt-0">
      {active && !finished && (
        <div className="absolute top-[22px] left-6 hidden flex-col gap-1.5 min-[1101px]:flex">
          <b
            className="text-game-boot rounded-full bg-white/90 px-4 py-1.5 text-lg font-bold"
            data-testid="game-turn"
          >
            {t("turnLabel")} <span className="text-game-indigo">{active.name}</span>
          </b>
          <span className="text-muted pl-2 text-sm">{t("box.pick")}</span>
        </div>
      )}
      <span
        className="text-game-boot absolute top-2 left-2 rounded-full bg-white/90 px-3 py-1 text-xs font-bold tabular-nums min-[721px]:top-[22px] min-[721px]:right-[172px] min-[721px]:left-auto min-[721px]:px-4 min-[721px]:py-1.5 min-[721px]:text-base"
        data-testid="box-counter"
      >
        {counter}
      </span>
      <ul
        className={cn(
          "flex justify-center min-[721px]:gap-[clamp(40px,12vw,220px)]",
          scores.length === 3 ? "gap-2" : "gap-6",
        )}
        aria-label={t("scoresLabel")}
      >
        {scores.map((item, index) => {
          const current = index === turn && !finished;
          const gain = gains?.list.find((entry) => entry.team === index);
          return (
            <li
              key={index}
              data-team={TEAM_COLORS[index]}
              data-active={current || undefined}
              data-testid="team-score"
              className="flex min-w-0 flex-col items-center gap-1 min-[721px]:min-w-[180px]"
            >
              <span
                className={cn(
                  "rounded-[12px] px-2.5 py-0.5 text-center text-xl font-black transition-[background-color,color,transform] duration-300 min-[721px]:px-4 min-[721px]:text-[clamp(24px,3vw,38px)]",
                  scores.length === 3 && "max-[720px]:px-1.5 max-[720px]:text-[15px]",
                  "leading-[1.15]",
                  current && "scale-105 bg-[var(--team)] text-white",
                )}
              >
                {item.name}
              </span>
              <span className="sr-only" aria-live="polite">
                {t("score", { team: item.name, score: item.score })}
              </span>
              <ScoreNumber
                score={item.score}
                gain={gains && gain ? { id: gains.id, points: gain.points } : null}
                className="text-[32px] font-black min-[721px]:text-[44px]"
              />
            </li>
          );
        })}
      </ul>
      <div className="absolute top-2 right-2 flex gap-1.5 min-[721px]:top-[18px] min-[721px]:right-[18px] min-[721px]:gap-2.5">
        {controls}
      </div>
    </header>
  );
}

/** Quti — o'lcham konteyneri: ichidagi raqam/belgilar katak o'lchamidan (`cq*`) olinadi. */
const TILE =
  "relative flex min-h-0 min-w-0 items-center justify-center rounded-[22px] leading-none font-black [container-type:size] focus-visible:ring-4 focus-visible:ring-game-gold focus-visible:outline-none max-[720px]:rounded-[14px]";
/** Quti raqami: hamma qutida bir xil o'lcham, ikki xonalisi ham tor katakka sig'adi (`cq*` — katakdan). */
const TILE_NUMBER = "text-[clamp(18px,min(56cqh,30cqw),96px)]";

function BoxTile({
  number,
  box,
  tone,
  tilt,
  flash,
  disabled,
  onOpen,
}: {
  number: number;
  box: BoxCell;
  tone: "a" | "b";
  tilt: string;
  flash: Flash | null;
  disabled: boolean;
  onOpen: () => void;
}) {
  const t = useTranslations("games.play");

  if (box.result === null) {
    return (
      <button
        type="button"
        onClick={onOpen}
        disabled={disabled}
        aria-label={t("box.label", { n: number })}
        data-testid={`box-${number}`}
        style={{ "--tilt": tilt } as CSSProperties}
        className={cn(
          TILE,
          "text-white transition-[translate,rotate,scale] duration-150 [text-shadow:0_3px_0_rgb(0_0_0/0.2)] enabled:hover:-translate-y-[3px] enabled:hover:scale-[1.03] enabled:hover:rotate-[var(--tilt)] enabled:active:translate-y-[2px] enabled:active:scale-[0.98] disabled:cursor-default motion-reduce:enabled:hover:translate-y-0 motion-reduce:enabled:hover:scale-100 motion-reduce:enabled:hover:rotate-0",
          tone === "a"
            ? "bg-game-tile-a shadow-[0_6px_0_var(--color-game-tile-a-deep)]"
            : "bg-game-tile-b shadow-[0_6px_0_var(--color-game-tile-b-deep)]",
        )}
      >
        <span className={TILE_NUMBER}>{number}</span>
      </button>
    );
  }

  const { result } = box;
  const Mark =
    result === "power" && box.power ? POWER_ICONS[box.power] : result === "correct" ? Check : X;
  const markTone =
    result === "correct"
      ? "bg-game-ok text-white"
      : result === "wrong"
        ? "bg-game-err text-white"
        : box.power && isGoodPower(box.power)
          ? "bg-game-ok-soft text-game-ok-ink"
          : "bg-game-bad-soft text-game-err-dark";

  return (
    <button
      type="button"
      disabled
      aria-label={t(`box.opened.${result}`, { n: number })}
      data-testid={`box-${number}`}
      data-result={result}
      className={cn(TILE, "border-border bg-subtle cursor-default border-2")}
    >
      {/* Ochilgan quti — so'nik raqam (o'yin-shou taxtasidagidek), burchakda natija belgisi. */}
      <span aria-hidden className={cn("text-border", TILE_NUMBER)}>
        {number}
      </span>
      {result === "power" && box.power ? (
        <PowerArt
          power={box.power}
          className="absolute top-1.5 right-1.5 size-[clamp(24px,42cqmin,56px)] opacity-90"
        />
      ) : (
        <span
          aria-hidden
          className={cn(
            "absolute top-1.5 right-1.5 flex size-[clamp(20px,28cqmin,36px)] items-center justify-center rounded-full",
            markTone,
          )}
        >
          <Mark className="size-[55%]" strokeWidth={3} />
        </span>
      )}
      {flash && <TileFlash flash={flash} />}
    </button>
  );
}

/** Yopilgan qutining ustida bir lahzalik oltin kartochka: "+15" yoki karta belgisi. */
function TileFlash({ flash }: { flash: Flash }) {
  const t = useTranslations("games.play");
  return (
    <span
      aria-hidden
      data-testid="box-flash"
      className="game-anim-tile-flash bg-game-gold text-game-gold-deep absolute -inset-1 z-[1] flex items-center justify-center rounded-[22px] shadow-[0_6px_0_var(--color-game-gold-ink)]"
    >
      {flash.power ? (
        <PowerArt power={flash.power} className="h-[88%] w-auto" />
      ) : (
        <span className="text-[clamp(18px,min(50cqh,34cqw),84px)] font-black">
          {flash.points ? t("points", { points: flash.points }) : "0"}
        </span>
      )}
    </span>
  );
}

const CARD_HEAD = {
  question: "bg-game-indigo",
  good: "bg-game-ok-dark",
  bad: "bg-game-err-dark",
} as const;

/** Savol/karta oynasi: yuqori rangli chiziq (jamoa, quti raqami, yopish) va jamoa rangidagi chiziq. */
function BoxCard({
  titleId,
  testId,
  head = "question",
  badge,
  teamName,
  teamColor,
  onDismiss,
  children,
}: {
  titleId: string;
  testId: string;
  head?: keyof typeof CARD_HEAD;
  badge: ReactNode;
  teamName: string;
  teamColor: TeamColor;
  /** Yo'q bo'lsa — yopish tugmasi ham, Esc ham yo'q (karta albatta qo'llanadi). */
  onDismiss?: () => void;
  children: ReactNode;
}) {
  const t = useTranslations("games");
  useEffect(() => {
    if (!onDismiss) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onDismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onDismiss]);

  return (
    <GameDialog
      underBanner
      labelledBy={titleId}
      className="game-box-type max-w-[1400px] rounded-[20px]"
      testId={testId}
    >
      <div className={cn("relative flex h-[74px] items-center justify-center", CARD_HEAD[head])}>
        <span
          data-team={teamColor}
          className="absolute top-5 left-[18px] hidden items-center gap-2 rounded-full bg-white/15 px-3.5 py-1.5 text-[15px] font-bold text-white min-[721px]:flex"
        >
          <i aria-hidden className="size-3 rounded-full bg-[var(--team)] ring-2 ring-white" />
          {teamName}
        </span>
        {badge}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label={t("modal.close")}
            data-testid="box-close"
            className="absolute top-[18px] right-4 flex size-[38px] items-center justify-center rounded-full bg-white/20 text-white focus-visible:ring-4 focus-visible:ring-white/60 focus-visible:outline-none"
          >
            <X className="size-5" strokeWidth={3} aria-hidden />
          </button>
        )}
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

function BoxQuestion({
  number,
  question,
  points,
  teamName,
  teamColor,
  onResolved,
  onCancel,
  onContinue,
}: {
  number: number;
  question: GameQuestion;
  points: number;
  teamName: string;
  teamColor: TeamColor;
  onResolved: (correct: boolean, ms: number) => void;
  onCancel: () => void;
  onContinue: () => void;
}) {
  const t = useTranslations("games.play");
  const locale = useLocale() as Locale;
  const titleId = useId();
  const round = useQuestionRound({ question, onResolved });
  const continueRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (round.outcome) continueRef.current?.focus();
  }, [round.outcome]);
  const correct = round.outcome?.correct === true;

  return (
    <BoxCard
      titleId={titleId}
      testId="box-question"
      badge={
        <>
          <span className="text-game-gold text-[42px] font-extrabold">
            <span className="sr-only">{t("box.modalLabel")} </span>
            {number}
          </span>
          <span
            className="border-game-gold-ring bg-game-gold-soft text-game-gold-ink ml-3 rounded-full border px-3 py-1 text-[15px] font-bold"
            data-testid="box-points"
          >
            {t("wheel.points", { points })}
          </span>
        </>
      }
      teamName={teamName}
      teamColor={teamColor}
      onDismiss={() => {
        if (round.outcome) onContinue();
        else if (!round.locked) onCancel();
      }}
    >
      {correct && <Sparks />}
      <div
        className={cn(
          "flex flex-col gap-[22px] p-[18px] min-[721px]:px-8 min-[721px]:pt-[26px] min-[721px]:pb-7",
          round.outcome && !correct && "game-anim-shake",
        )}
      >
        {question.image && <QuestionImage src={question.image} className="max-h-[220px]" />}
        <h1
          id={titleId}
          className="text-center text-[clamp(26px,3.2vw,42px)] leading-[1.25] font-bold"
        >
          {getLocalized(question.text, locale)}
        </h1>
        <OptionGrid question={question} round={round} large />
        {round.outcome ? (
          <AnswerFeedback
            outcome={round.outcome}
            question={question}
            correctIndex={round.correctIndex}
            points={points}
          >
            <button
              ref={continueRef}
              type="button"
              onClick={onContinue}
              className={whiteButton}
              data-testid="game-next"
            >
              {t("continue")}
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
    </BoxCard>
  );
}

const choiceButton =
  "game-press rounded-[14px] border-2 px-5 py-2.5 text-xl font-black transition-colors focus-visible:ring-4 focus-visible:ring-game-gold focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40";

/**
 * Maxsus quti kartasi: belgisi, nomi va ta'siri. Magnit/almashuv/saxiylik jamoa (va ball) tanlashni
 * so'raydi — boshqa jamoa bitta bo'lsa u o'zi tanlanadi. Tugma bosilganda ta'sir qo'llanadi.
 */
function BoxPower({
  number,
  power,
  scores,
  turn,
  teamColor,
  onApply,
}: {
  number: number;
  power: PowerId;
  scores: TeamResult[];
  turn: number;
  teamColor: TeamColor;
  onApply: (choice: PowerChoice) => void;
}) {
  const t = useTranslations("games.play.box");
  const { play } = useSound();
  const titleId = useId();
  const good = isGoodPower(power);
  const targets = powerNeedsTarget(power) ? powerTargets(scores, turn, power) : [];
  const [target, setTarget] = useState<number | undefined>(() =>
    targets.length === 1 ? targets[0] : undefined,
  );
  const [amount, setAmount] = useState<number | undefined>();
  const applyRef = useRef<HTMLButtonElement>(null);
  const needsAmount = powerNeedsAmount(power);
  // Olish — nishondagi ball, berish — o'zimizdagi ball chegarasi.
  const available =
    power === "magnet"
      ? target !== undefined
        ? (scores[target]?.score ?? 0)
        : 0
      : (scores[turn]?.score ?? 0);
  const ready =
    (!powerNeedsTarget(power) || target !== undefined) && (!needsAmount || amount !== undefined);

  useEffect(() => {
    const timer = window.setTimeout(
      () => play(good ? "powerGood" : "powerBad"),
      POWER_SOUND_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [good, play]);

  useEffect(() => {
    if (ready) applyRef.current?.focus();
  }, [ready]);

  return (
    <BoxCard
      titleId={titleId}
      testId="box-power"
      head={good ? "good" : "bad"}
      badge={
        <span className="flex items-center gap-3 text-white">
          <span className="text-[32px] leading-none font-black tracking-[1px] uppercase [text-shadow:0_2px_0_rgb(0_0_0/0.2)] min-[721px]:text-[40px]">
            {t(good ? "power.good" : "power.bad")}
          </span>
          <span className="rounded-full bg-white/20 px-3 py-1 text-base font-extrabold tabular-nums">
            <span className="sr-only">{t("modalLabel")} </span>
            {number}
          </span>
        </span>
      }
      teamName={scores[turn]?.name ?? ""}
      teamColor={teamColor}
    >
      {good && <Sparks />}
      <div
        className="flex flex-col items-center gap-5 p-[18px] text-center min-[721px]:px-8 min-[721px]:pt-8 min-[721px]:pb-8"
        data-power={power}
      >
        <span
          aria-hidden
          className={cn(
            "flex size-[190px] items-center justify-center rounded-full min-[721px]:size-[250px]",
            good ? "bg-game-ok-soft text-game-ok-dark" : "bg-game-bad-soft text-game-err-dark",
          )}
        >
          <PowerArt
            power={power}
            className="game-anim-power size-[170px] min-[721px]:size-[230px]"
          />
        </span>
        <div className={cn("flex flex-col gap-2", !good && "game-anim-shake")}>
          <h1
            id={titleId}
            className="text-[clamp(34px,4vw,56px)] leading-[1.05] font-black"
            data-testid="box-power-title"
          >
            {t(`power.items.${power}.title`)}
          </h1>
          <p
            className={cn(
              "mx-auto max-w-[28ch] text-[clamp(20px,2.2vw,30px)] leading-snug font-extrabold text-balance",
              good ? "text-game-ok-ink" : "text-game-err-dark",
            )}
          >
            {t(`power.items.${power}.text`)}
          </p>
        </div>

        {targets.length > 1 && (
          <fieldset className="flex flex-col items-center gap-2.5">
            <legend className="text-muted mb-2.5 text-xl font-extrabold">
              {t("power.pickTeam")}
            </legend>
            <div className="flex flex-wrap justify-center gap-2.5">
              {targets.map((index) => (
                <button
                  key={index}
                  type="button"
                  data-team={TEAM_COLORS[index]}
                  aria-pressed={target === index}
                  onClick={() => {
                    play("tap");
                    setTarget(index);
                  }}
                  data-testid={`power-team-${index}`}
                  className={cn(
                    choiceButton,
                    "border-[var(--team)] [--press-deep:var(--team-deep)]",
                    target === index
                      ? "bg-[var(--team)] text-white"
                      : "bg-surface text-[var(--team)]",
                  )}
                >
                  {scores[index]?.name} · {scores[index]?.score}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        {needsAmount && (
          <fieldset className="flex flex-col items-center gap-2.5">
            <legend className="text-muted mb-2.5 text-xl font-extrabold">
              {t("power.pickAmount")}
            </legend>
            <div className="flex flex-wrap justify-center gap-2.5">
              {POWER_AMOUNTS.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={amount === value}
                  disabled={target === undefined || value > available}
                  onClick={() => {
                    play("tap");
                    setAmount(value);
                  }}
                  data-testid={`power-amount-${value}`}
                  className={cn(
                    choiceButton,
                    "border-game-gold-ring tabular-nums [--press-deep:var(--color-game-gold-ink)]",
                    amount === value
                      ? "bg-game-gold text-game-gold-deep"
                      : "bg-game-gold-soft text-game-gold-ink",
                  )}
                >
                  {value}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <button
          ref={applyRef}
          type="button"
          disabled={!ready}
          onClick={() => onApply({ target, amount })}
          data-testid="box-power-apply"
          className={cn(
            primaryButton,
            "min-w-[220px] gap-2 text-2xl font-black disabled:cursor-not-allowed disabled:opacity-50",
            good
              ? "bg-game-ok [--press-deep:var(--color-game-ok-dark)]"
              : "bg-game-err [--press-deep:var(--color-game-err-dark)]",
          )}
        >
          {good ? (
            <Check className="size-6" strokeWidth={3} aria-hidden />
          ) : (
            <X className="size-6" strokeWidth={3} aria-hidden />
          )}
          {t(good ? "power.okay" : "power.oops")}
        </button>
      </div>
    </BoxCard>
  );
}

function BoxEnd() {
  const t = useTranslations("games.play");
  const { play } = useSound();
  const titleId = useId();
  const slug = useGameStore((state) => state.topic?.slug ?? "");
  useEffect(() => play("tada"), [play]);

  return (
    <GameDialog
      labelledBy={titleId}
      className="game-box-type max-w-[520px] rounded-[28px]"
      testId="box-end"
    >
      <Confetti />
      <div className="flex flex-col items-center gap-3 p-9 text-center">
        <h2 id={titleId} className="text-[44px] leading-tight font-extrabold tracking-[-1px]">
          {t("box.endTitle")}
        </h2>
        <p className="text-muted text-lg">{t("box.endText")}</p>
        <Link
          href={gameResultPath(slug)}
          className={cn(primaryButton, "mt-3")}
          data-testid="game-see-result"
        >
          {t("seeResult")}
        </Link>
      </div>
    </GameDialog>
  );
}
