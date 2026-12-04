"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { GameQuestion } from "@/lib/games/api";
import type { TeamColor } from "@/lib/games/config";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { cn } from "@/lib/utils/cn";
import { AnswerFeedback, OptionGrid, Sparks, whiteButton } from "./AnswerFeedback";
import { GameDialog } from "./GameDialog";
import { QuestionImage } from "./QuestionImage";
import { useQuestionRound } from "./useQuestionRound";

const CARD_HEAD = {
  question: "bg-game-indigo",
  good: "bg-game-ok-dark",
  bad: "bg-game-err-dark",
} as const;

/**
 * Savol/karta oynasi (Sirli quti va Omad charhi — bir xil): o'yin sarlavhasi ostida ochiladi (ovoz,
 * to'liq ekran va chiqish ishlaydi), yuqorida rangli chiziq (jamoa, raqam, yopish) va jamoa
 * rangidagi chiziq.
 */
export function QuestionCard({
  titleId,
  testId,
  closeTestId,
  head = "question",
  badge,
  teamName,
  teamColor,
  onDismiss,
  children,
}: {
  titleId: string;
  testId: string;
  closeTestId?: string;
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
          className="absolute top-1/2 left-[18px] hidden -translate-y-1/2 items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-[15px] font-extrabold text-[var(--team)] shadow-[0_2px_0_rgb(0_0_0/0.15)] min-[721px]:flex"
        >
          <i aria-hidden className="size-3.5 rounded-full bg-[var(--team)]" />
          {teamName}
        </span>
        {badge}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label={t("modal.close")}
            data-testid={closeTestId}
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

/**
 * Savol oynasi (Sirli quti va Omad charhi): raqam va ball, savol, variantlar, javobdan keyin izoh.
 * Javobgacha yopish/Esc — savol bekor (quti yopiq qoladi, sektor charxda qoladi); javobdan keyin —
 * davom etish. `kind` — `data-testid` prefiksi (`box-question`, `wheel-points`, …).
 */
export function QuestionModal({
  kind,
  number,
  numberLabel,
  question,
  points,
  teamName,
  teamColor,
  continueLabel,
  onResolved,
  onCancel,
  onContinue,
}: {
  kind: "box" | "wheel";
  number: number;
  /** Ekran o'quvchi uchun raqam oldidan («Quti», «Sektor»). */
  numberLabel: string;
  question: GameQuestion;
  points: number;
  teamName: string;
  teamColor: TeamColor;
  continueLabel: string;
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
    <QuestionCard
      titleId={titleId}
      testId={`${kind}-question`}
      closeTestId={`${kind}-close`}
      badge={
        <>
          <span
            className="text-game-gold text-[42px] font-extrabold"
            data-testid={`${kind}-number`}
          >
            <span className="sr-only">{numberLabel} </span>
            {number}
          </span>
          <span
            className="border-game-gold-ring bg-game-gold-soft text-game-gold-ink ml-3 rounded-full border px-3 py-1 text-[15px] font-bold"
            data-testid={`${kind}-points`}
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
              {continueLabel}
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
    </QuestionCard>
  );
}
