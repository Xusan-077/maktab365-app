import { useState } from "react";
import { useTranslations } from "next-intl";
import { CheckCircle2, RotateCcw, XCircle } from "lucide-react";
import type { QuizSlideData } from "@/lib/presentations/types";
import { cn } from "@/lib/utils/cn";
import { RichText } from "../RichText";
import { DECK_BUTTON_GHOST, DECK_BUTTON_PRIMARY, DECK_CARD, SlideHeading } from "../slide-parts";

const LETTERS = ["A", "B", "C", "D"];

/**
 * Savollar birma-bir: variant tanlanadi → to'g'ri/xato va izoh → «Keyingi savol». Oxirida natija
 * (`onScore` — jarayonga yoziladi) va «Qayta yechish».
 */
export function QuizSlide({
  slide,
  onScore,
}: {
  slide: QuizSlideData;
  onScore?: (score: number, total: number) => void;
}) {
  const t = useTranslations("deck.quiz");
  const total = slide.questions.length;
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>(() => slide.questions.map(() => null));
  const finished = current >= total;
  const score = answers.filter((answer, index) => answer === slide.questions[index]?.answer).length;

  const choose = (option: number) => {
    if (answers[current] !== null) return;
    setAnswers((previous) => previous.map((value, index) => (index === current ? option : value)));
  };

  const next = () => {
    const after = current + 1;
    setCurrent(after);
    if (after >= total) onScore?.(score, total);
  };

  const restart = () => {
    setAnswers(slide.questions.map(() => null));
    setCurrent(0);
  };

  if (finished) {
    const perfect = score === total;
    return (
      <div className="flex flex-col gap-5">
        <SlideHeading text={slide.heading} />
        <div
          className={cn(DECK_CARD, "deck-enter flex flex-col items-center gap-3 p-8 text-center")}
          data-testid="quiz-result"
        >
          <p className="deck-display text-6xl font-extrabold text-(--deck-accent) tabular-nums">
            {t("score", { score, total })}
          </p>
          <p className="text-lg font-bold">{perfect ? t("perfect") : t("done")}</p>
          <button type="button" className={DECK_BUTTON_GHOST} onClick={restart}>
            <RotateCcw className="size-4" aria-hidden />
            {t("retry")}
          </button>
        </div>
      </div>
    );
  }

  const question = slide.questions[current]!;
  const picked = answers[current] ?? null;
  const answered = picked !== null;
  const correct = picked === question.answer;

  return (
    <div className="flex flex-col gap-4">
      <SlideHeading text={slide.heading} eyebrow={t("progress", { n: current + 1, total })} />
      <fieldset key={current} className="deck-enter flex flex-col gap-3">
        <legend className="mb-3 text-xl font-bold">
          <RichText text={question.question} />
        </legend>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {question.options.map((option, index) => {
            const isAnswer = index === question.answer;
            const isPicked = index === picked;
            return (
              <button
                key={index}
                type="button"
                disabled={answered && !isPicked && !isAnswer}
                aria-pressed={isPicked}
                onClick={() => choose(index)}
                data-testid="quiz-option"
                className={cn(
                  "flex min-h-14 items-center gap-3 rounded-xl border-2 px-4 py-2 text-left font-semibold transition-colors",
                  !answered &&
                    "border-(--deck-line) bg-(--deck-surface) hover:border-(--deck-accent)",
                  answered && isAnswer && "border-(--deck-good) bg-(--deck-good-soft)",
                  answered &&
                    isPicked &&
                    !isAnswer &&
                    "deck-shake border-(--deck-bad) bg-(--deck-bad-soft)",
                  answered && !isPicked && !isAnswer && "border-(--deck-line) opacity-50",
                )}
              >
                <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-(--deck-accent-soft) text-sm font-extrabold text-(--deck-accent)">
                  {LETTERS[index]}
                </span>
                <span className="flex-1">
                  <RichText text={option} />
                </span>
                {answered && isAnswer && (
                  <CheckCircle2 className="size-5 text-(--deck-good)" aria-label={t("correct")} />
                )}
                {answered && isPicked && !isAnswer && (
                  <XCircle className="size-5 text-(--deck-bad)" aria-label={t("wrong")} />
                )}
              </button>
            );
          })}
        </div>
      </fieldset>
      {answered && (
        <div
          role="status"
          className={cn(
            "deck-enter flex flex-col gap-3 rounded-xl border-l-4 p-4 sm:flex-row sm:items-center",
            correct
              ? "border-(--deck-good) bg-(--deck-good-soft)"
              : "border-(--deck-bad) bg-(--deck-bad-soft)",
          )}
        >
          <p className="flex-1">
            <strong className="font-bold">{correct ? t("correct") : t("wrong")}</strong>{" "}
            <RichText text={question.explanation} />
          </p>
          <button
            type="button"
            className={DECK_BUTTON_PRIMARY}
            onClick={next}
            data-testid="quiz-next"
          >
            {current + 1 < total ? t("next") : t("finish")}
          </button>
        </div>
      )}
    </div>
  );
}
