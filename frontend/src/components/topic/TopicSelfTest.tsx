"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ClipboardCheck, RotateCcw, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { QuestionImage } from "@/components/games/QuestionImage";
import { useAuth } from "@/hooks/useAuth";
import { useMe } from "@/hooks/useMe";
import { AnswerList } from "@/components/topic/AnswerList";
import { Button, buttonVariants } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Skeleton } from "@/components/ui/Skeleton";
import { trackEvent } from "@/lib/analytics/ga";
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
import { Link } from "@/lib/i18n/navigation";
import { pdfQueries } from "@/lib/pdf-books/queries";
import { cn } from "@/lib/utils/cn";
import { gameTopicSlug, topicTestPath } from "@/lib/utils/routes";
import { useAuthModalStore } from "@/stores/auth-modal.store";

const CARD = "border-ds-line bg-ds-surface rounded-ds border p-4";

/**
 * Mavzu panelidagi «Test». Mehmon — kirishga, o'quvchi — panelidagi testga (jon, yulduz, XP);
 * ustoz va xodimlar — shu yerdagi o'z-o'zini tekshirish (XP'siz).
 */
export function TopicSelfTest({ chapterId, bookId }: { chapterId: string; bookId: string }) {
  const { status } = useAuth();
  const me = useMe();
  if (status === "loading" || (status === "authenticated" && me.isPending)) {
    return <Skeleton className="rounded-ds h-32" />;
  }
  if (status !== "authenticated") return <QuizLogin chapterId={chapterId} bookId={bookId} />;
  if (me.data?.role === "student") return <QuizEntry chapterId={chapterId} bookId={bookId} />;
  return <PracticeTest chapterId={chapterId} />;
}

function IntroCard({ title, lead, action }: { title: string; lead: string; action: ReactNode }) {
  return (
    <div className={cn(CARD, "flex flex-col gap-3")} data-testid="topic-test-intro">
      <div className="flex items-center gap-3">
        <span className="bg-ds-accent-tint text-ds-accent-ink rounded-ds-sm flex size-11 shrink-0 items-center justify-center">
          <ClipboardCheck className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-ds-ink text-sm font-bold">{title}</p>
          <p className="text-ds-muted text-xs">{lead}</p>
        </div>
      </div>
      {action}
    </div>
  );
}

const PRIMARY = "bg-ds-accent hover:bg-ds-accent-ink text-ds-on-accent rounded-ds-sm h-11";

function QuizLogin({ chapterId, bookId }: { chapterId: string; bookId: string }) {
  const t = useTranslations("topic.test");
  const locale = useLocale();
  const openModal = useAuthModalStore((s) => s.openModal);
  const book = useQuery(pdfQueries.book(bookId));
  const login = () => {
    if (!book.data) return;
    openModal({ reason: "result", returnTo: `/${locale}${topicTestPath(book.data, chapterId)}` });
  };
  return (
    <IntroCard
      title={t("introTitle")}
      lead={t("loginLead")}
      action={
        <Button onClick={login} className={PRIMARY} data-testid="topic-test-login">
          {t("login")}
        </Button>
      }
    />
  );
}

function QuizEntry({ chapterId, bookId }: { chapterId: string; bookId: string }) {
  const t = useTranslations("topic.test");
  const book = useQuery(pdfQueries.book(bookId));
  const map = useQuery(pdfQueries.bookMap(bookId));
  if (book.isPending || map.isPending) return <Skeleton className="rounded-ds h-32" />;
  const ready = map.data?.some((item) => item.chapter_id === chapterId && item.test_available);
  if (!ready || !book.data) return <Unavailable />;
  return (
    <IntroCard
      title={t("introTitle")}
      lead={t("quizLead")}
      action={
        <Link
          href={topicTestPath(book.data, chapterId)}
          className={buttonVariants({ className: PRIMARY })}
          data-testid="topic-test-open"
        >
          {t("start")}
        </Link>
      }
    />
  );
}

function Unavailable() {
  const t = useTranslations("topic.test");
  return (
    <EmptyState icon={ClipboardCheck}>
      <span data-testid="topic-test-unavailable">{t("unavailable")}</span>
    </EmptyState>
  );
}

function PracticeTest({ chapterId }: { chapterId: string }) {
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
  if (!topic.data) return <Unavailable />;
  const context = {
    grade: topic.data.grade,
    subject: topic.data.subject?.slug,
    topicId: chapterId,
  };
  const start = () => {
    setAttempt((value) => value + 1);
    trackEvent("test_start", context);
  };
  if (attempt === 0) {
    const count = Math.min(SELF_TEST_COUNT, topic.data.question_count);
    return (
      <IntroCard
        title={t("introTitle")}
        lead={t("introLead", { count })}
        action={
          <Button onClick={start} className={PRIMARY} data-testid="topic-test-start">
            {t("start")}
          </Button>
        }
      />
    );
  }
  return (
    <SelfTestRun
      key={attempt}
      slug={slug}
      attempt={attempt}
      onFinish={() => trackEvent("test_finish", context)}
      onRestart={start}
    />
  );
}

function SelfTestRun({
  slug,
  attempt,
  onFinish,
  onRestart,
}: {
  slug: string;
  attempt: number;
  onFinish: () => void;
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
      onNext={() => {
        if (index + 1 === questions.data.questions.length) onFinish();
        setIndex(index + 1);
      }}
    />
  );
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
      <AnswerList
        options={question.options}
        answer={answer}
        pendingId={pendingId}
        onChoose={(id) => void choose(id)}
      />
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
