"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ClipboardCheck, RotateCcw, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { QuestionImage } from "@/components/games/QuestionImage";
import { useRecordTopicTest } from "@/hooks/useRecordTopicTest";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Skeleton } from "@/components/ui/Skeleton";
import { retryUnlessClientError } from "@/lib/api/retry";
import { getGamesApi, type GameQuestion } from "@/lib/games/api";
import { gameKeys, gameQueries } from "@/lib/games/queries";
import {
  SELF_TEST_COUNT,
  summarizeSelfTest,
  type SelfTestAnswer,
  type SelfTestSummary,
} from "@/lib/games/self-test";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { cn } from "@/lib/utils/cn";
import { gameTopicSlug } from "@/lib/utils/routes";

const CARD = "border-ds-line bg-ds-surface rounded-ds border p-4";

/**
 * Mavzu panelidagi «Test»: o'yin savollaridan o'z-o'zini tekshirish (bitta o'quvchi, taymersiz).
 * Har javob darhol tekshiriladi, oxirida natija va xatolar tahlili.
 */
export function TopicSelfTest({ chapterId }: { chapterId: string }) {
  const t = useTranslations("topic.test");
  const slug = gameTopicSlug(chapterId);
  const topic = useQuery(gameQueries.topic(slug));
  // 0 — boshlanmagan; har yangi urinish yangi tasodifiy savollar.
  const [attempt, setAttempt] = useState(0);

  if (topic.isPending) return <Skeleton className="rounded-ds h-32" />;
  if (topic.isError) {
    return (
      <div className={cn(CARD, "flex items-center justify-between gap-3")} role="alert">
        <p className="text-ds-muted text-sm">{t("loadError")}</p>
        <Button variant="secondary" size="sm" onClick={() => void topic.refetch()}>
          {t("retry")}
        </Button>
      </div>
    );
  }
  if (!topic.data) {
    return (
      <EmptyState icon={ClipboardCheck}>
        <span data-testid="topic-test-unavailable">{t("unavailable")}</span>
      </EmptyState>
    );
  }
  if (attempt === 0) {
    const count = Math.min(SELF_TEST_COUNT, topic.data.question_count);
    return (
      <div className={cn(CARD, "flex flex-col gap-3")} data-testid="topic-test-intro">
        <div className="flex items-center gap-3">
          <span className="bg-ds-accent-tint text-ds-accent-ink rounded-ds-sm flex size-11 shrink-0 items-center justify-center">
            <ClipboardCheck className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-ds-ink text-sm font-bold">{t("introTitle")}</p>
            <p className="text-ds-muted text-xs">{t("introLead", { count })}</p>
          </div>
        </div>
        <Button
          onClick={() => setAttempt(1)}
          className="bg-ds-accent hover:bg-ds-accent-ink text-ds-on-accent rounded-ds-sm h-11"
          data-testid="topic-test-start"
        >
          {t("start")}
        </Button>
      </div>
    );
  }
  return (
    <SelfTestRun
      key={attempt}
      chapterId={chapterId}
      slug={slug}
      attempt={attempt}
      onRestart={() => setAttempt((value) => value + 1)}
    />
  );
}

function SelfTestRun({
  chapterId,
  slug,
  attempt,
  onRestart,
}: {
  chapterId: string;
  slug: string;
  attempt: number;
  onRestart: () => void;
}) {
  const t = useTranslations("topic.test");
  const questions = useQuery({
    queryKey: [...gameKeys.topic(slug), "self-test", attempt] as const,
    queryFn: () => getGamesApi().questions(slug, SELF_TEST_COUNT),
    staleTime: Infinity,
    gcTime: 0,
    retry: retryUnlessClientError,
  });
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<SelfTestAnswer[]>([]);
  const list = questions.data?.questions;
  const summary = list && index >= list.length ? summarizeSelfTest(list, answers) : null;
  useRecordTopicTest(chapterId, summary);

  if (questions.isPending) return <Skeleton className="rounded-ds h-64" />;
  if (questions.isError) {
    return (
      <div className={cn(CARD, "flex items-center justify-between gap-3")} role="alert">
        <p className="text-ds-muted text-sm">{t("loadError")}</p>
        <Button variant="secondary" size="sm" onClick={() => void questions.refetch()}>
          {t("retry")}
        </Button>
      </div>
    );
  }
  if (summary) return <SelfTestResult summary={summary} onRestart={onRestart} />;
  const question = questions.data.questions[index];
  return (
    <SelfTestQuestion
      key={question.id}
      question={question}
      position={index + 1}
      total={questions.data.questions.length}
      answer={answers.find((item) => item.questionId === question.id) ?? null}
      onAnswer={(answer) => setAnswers((prev) => [...prev, answer])}
      onNext={() => setIndex((value) => value + 1)}
    />
  );
}

type OptionState = "idle" | "pending" | "correct" | "wrong" | "dim";

const OPTION_STYLES: Record<OptionState, string> = {
  idle: "border-ds-line bg-ds-surface text-ds-ink hover:border-ds-accent-line hover:bg-ds-accent-wash",
  pending: "border-ds-accent-line bg-ds-accent-wash text-ds-ink",
  correct: "border-ds-ok bg-ds-ok-bg text-ds-ok-ink",
  wrong: "border-danger bg-danger-soft text-danger-soft-foreground",
  dim: "border-ds-line bg-ds-surface text-ds-muted",
};

function optionState(
  optionId: string,
  answer: SelfTestAnswer | null,
  pendingId: string | null,
): OptionState {
  if (!answer) return optionId === pendingId ? "pending" : "idle";
  if (optionId === answer.correctId) return "correct";
  if (optionId === answer.chosenId) return "wrong";
  return "dim";
}

function SelfTestQuestion({
  question,
  position,
  total,
  answer,
  onAnswer,
  onNext,
}: {
  question: GameQuestion;
  position: number;
  total: number;
  answer: SelfTestAnswer | null;
  onAnswer: (answer: SelfTestAnswer) => void;
  onNext: () => void;
}) {
  const t = useTranslations("topic.test");
  const locale = useLocale() as Locale;
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const nextRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (answer) nextRef.current?.focus();
  }, [answer]);

  const choose = async (optionId: string) => {
    if (answer || pendingId) return;
    setPendingId(optionId);
    setFailed(false);
    try {
      const result = await getGamesApi().check(question.answer_token, optionId);
      onAnswer({
        questionId: question.id,
        chosenId: optionId,
        correctId: result.correct_option_id,
      });
    } catch {
      setFailed(true);
    } finally {
      setPendingId(null);
    }
  };

  const correct = answer !== null && answer.chosenId === answer.correctId;
  return (
    <div className="flex flex-col gap-4" data-testid="topic-test-question">
      <ProgressBar
        value={position - (answer ? 0 : 1)}
        max={total}
        label={t("progress", { current: position, total })}
      />
      <div className={cn(CARD, "flex flex-col gap-3")}>
        <p className="text-ds-muted text-xs font-bold tabular-nums">
          {t("progress", { current: position, total })}
        </p>
        <p className="text-ds-ink text-base leading-relaxed font-semibold text-pretty">
          {getLocalized(question.text, locale)}
        </p>
        {question.image && <QuestionImage src={question.image} className="max-h-48" />}
      </div>
      <ul className="flex flex-col gap-2">
        {question.options.map((option, optionIndex) => {
          const state = optionState(option.id, answer, pendingId);
          return (
            <li key={option.id}>
              <button
                type="button"
                onClick={() => void choose(option.id)}
                disabled={answer !== null || pendingId !== null}
                data-state={state}
                className={cn(
                  "rounded-ds-sm flex min-h-12 w-full items-center gap-3 border px-3 py-2.5 text-left text-sm transition-colors disabled:cursor-default",
                  OPTION_STYLES[state],
                )}
              >
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-current/30 text-xs font-bold">
                  {state === "correct" ? (
                    <Check className="size-4" aria-hidden />
                  ) : state === "wrong" ? (
                    <X className="size-4" aria-hidden />
                  ) : (
                    String.fromCharCode(65 + optionIndex)
                  )}
                </span>
                <span className="min-w-0 flex-1">{getLocalized(option.text, locale)}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <div aria-live="polite" className="min-h-0">
        {failed && (
          <p className="text-danger text-sm" role="alert">
            {t("checkError")}
          </p>
        )}
        {answer && (
          <p
            className={cn("text-sm font-bold", correct ? "text-ds-ok-ink" : "text-danger")}
            data-testid="topic-test-feedback"
          >
            {correct ? t("correct") : t("wrong")}
          </p>
        )}
      </div>
      {answer && (
        <Button
          ref={nextRef}
          onClick={onNext}
          className="bg-ds-accent hover:bg-ds-accent-ink text-ds-on-accent rounded-ds-sm h-11"
          data-testid="topic-test-next"
        >
          {position === total ? t("finish") : t("next")}
        </Button>
      )}
    </div>
  );
}

function SelfTestResult({
  summary,
  onRestart,
}: {
  summary: SelfTestSummary;
  onRestart: () => void;
}) {
  const t = useTranslations("topic.test");
  const locale = useLocale() as Locale;
  const band = summary.percent >= 80 ? "great" : summary.percent >= 50 ? "good" : "low";
  const optionText = (question: GameQuestion, id: string) => {
    const option = question.options.find((item) => item.id === id);
    return option ? getLocalized(option.text, locale) : "";
  };
  return (
    <div className="flex flex-col gap-4" data-testid="topic-test-result">
      <div className={cn(CARD, "flex flex-col items-center gap-1 text-center")}>
        <p className="text-ds-ink text-3xl font-extrabold tabular-nums">
          {t("score", { correct: summary.correct, total: summary.total })}
        </p>
        <p className="text-ds-muted text-sm">{t(`band.${band}`, { percent: summary.percent })}</p>
      </div>
      {summary.mistakes.length > 0 && (
        <section aria-labelledby="topic-test-mistakes" className="flex flex-col gap-2">
          <h3 id="topic-test-mistakes" className="text-ds-ink text-sm font-bold">
            {t("mistakesTitle", { count: summary.mistakes.length })}
          </h3>
          <ul className="flex flex-col gap-2">
            {summary.mistakes.map(({ question, chosenId, correctId }) => (
              <li key={question.id} className={cn(CARD, "flex flex-col gap-2 text-sm")}>
                <p className="text-ds-ink font-semibold text-pretty">
                  {getLocalized(question.text, locale)}
                </p>
                <p className="text-danger flex items-start gap-1.5">
                  <X className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span>{t("yourAnswer", { answer: optionText(question, chosenId) })}</span>
                </p>
                <p className="text-ds-ok-ink flex items-start gap-1.5">
                  <Check className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span>{t("rightAnswer", { answer: optionText(question, correctId) })}</span>
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Button variant="secondary" onClick={onRestart} data-testid="topic-test-restart">
        <RotateCcw className="size-4" aria-hidden />
        {t("restart")}
      </Button>
    </div>
  );
}
