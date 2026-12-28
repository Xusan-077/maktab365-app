"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Flame, Heart, ListChecks, Volume2, VolumeX } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { QuestionImage } from "@/components/games/QuestionImage";
import { RankBadge } from "@/components/rank/RankBadge";
import { AnswerList } from "@/components/topic/AnswerList";
import { Button, buttonVariants } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { useSound } from "@/hooks/useSound";
import { useTrackEvent } from "@/hooks/useTrackEvent";
import { trackEvent } from "@/lib/analytics/ga";
import { ApiError } from "@/lib/api/types";
import { retryUnlessClientError } from "@/lib/api/retry";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { Link } from "@/lib/i18n/navigation";
import { mistakeQueries } from "@/lib/mistakes/api";
import { quizApi, quizQueries, type QuizAnswerResult, type QuizSession } from "@/lib/quiz/api";
import { streakOf } from "@/lib/quiz/streak";
import { rankOf } from "@/lib/ranks/ranks";
import { cn } from "@/lib/utils/cn";
import { QuizPath } from "./QuizPath";
import { QuizResult } from "./QuizResult";

const CARD = "border-ds-line bg-ds-surface rounded-3xl border p-5";
const LIVES = 3;
const FIRE_STREAK = 3;

interface Props {
  chapterId: string;
  grade: number;
  /** Fan slug'i. */
  subject: string;
  backHref: string;
}

/** Mavzu testi: 10 nuqtali yo'l, 3 jon, taymersiz. Yopilsa, sessiya shu joyidan davom etadi. */
export function QuizView({ chapterId, grade, subject, backHref }: Props) {
  const t = useTranslations("quiz");
  const query = useQuery({ ...quizQueries.session(chapterId), retry: retryUnlessClientError });
  const back = (
    <Link href={backHref} className={buttonVariants({ variant: "secondary" })}>
      {t("back")}
    </Link>
  );

  if (query.isPending) return <Skeleton className="h-96 w-full rounded-3xl" />;
  if (query.isError) {
    const short = query.error instanceof ApiError && query.error.code === "not_enough_questions";
    return (
      <EmptyState
        icon={ListChecks}
        action={
          <span className="flex flex-wrap justify-center gap-2">
            {!short && <Button onClick={() => void query.refetch()}>{t("retry")}</Button>}
            {back}
          </span>
        }
      >
        {short ? t("notEnough") : t("loadError")}
      </EmptyState>
    );
  }
  return (
    <QuizRun
      key={query.data.id}
      chapterId={chapterId}
      grade={grade}
      subject={subject}
      session={query.data}
      back={back}
      onRestart={() => void query.refetch()}
      restarting={query.isFetching}
    />
  );
}

interface Answered {
  result: QuizAnswerResult;
  chosenId: string;
}

function QuizRun({
  chapterId,
  grade,
  subject,
  session,
  back,
  onRestart,
  restarting,
}: {
  chapterId: string;
  grade: number;
  subject: string;
  session: QuizSession;
  back: React.ReactNode;
  onRestart: () => void;
  restarting: boolean;
}) {
  const t = useTranslations("quiz");
  const locale = useLocale() as Locale;
  const queryClient = useQueryClient();
  const sound = useSound();
  const [answered, setAnswered] = useState<Answered | null>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const question = session.question;
  const live = answered?.result.session ?? session;
  // Yarmida qolgan testga qaytish — yangi boshlash emas.
  const fresh = session.status === "active" && session.answers.length === 0;
  useTrackEvent("test_start", fresh ? session.id : undefined, {
    grade,
    subject,
    topicId: chapterId,
  });

  useEffect(() => {
    if (answered) nextRef.current?.focus();
  }, [answered]);

  const submit = useMutation({
    mutationFn: (optionId: string) => quizApi.answer(session.id, question!.id, optionId),
    onSuccess: (result, chosenId) => {
      setAnswered({ result, chosenId });
      sound.play(result.correct ? "correct" : "wrong");
      if (result.session.status !== "active") {
        trackEvent("test_finish", { grade, subject, topicId: chapterId });
        void queryClient.invalidateQueries({ queryKey: ["pdf-topic-progress"] });
        void queryClient.invalidateQueries({ queryKey: quizQueries.xp().queryKey });
        void queryClient.invalidateQueries({ queryKey: mistakeQueries.root });
        void queryClient.invalidateQueries({ queryKey: ["rating"] });
      }
    },
    // Boshqa oynada javob berilgan: serverdagi holat qayta olinadi.
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) onRestart();
    },
  });

  const next = () => {
    if (!answered) return;
    queryClient.setQueryData(quizQueries.session(chapterId).queryKey, answered.result.session);
    setAnswered(null);
    submit.reset();
  };

  const streak = streakOf(live.answers);
  const rank = rankOf(live.total_xp);
  const header = (
    <>
      <div className="flex items-center justify-between gap-3">
        <span role="img" aria-label={t("lives", { lives: live.lives })} className="flex gap-1">
          {Array.from({ length: LIVES }, (_, i) => (
            <Heart
              key={i}
              data-testid="quiz-life"
              data-full={i < live.lives}
              className={cn("size-6", i < live.lives ? "text-danger fill-current" : "text-ds-line")}
              aria-hidden
            />
          ))}
        </span>
        <span aria-live="polite" className="flex min-h-7 items-center gap-1.5">
          {streak >= FIRE_STREAK && (
            <span className="text-ds-ink flex items-center gap-1.5 text-sm font-bold">
              <Flame className="quiz-fire size-6 fill-amber-400 text-orange-600" aria-hidden />
              {t("fire", { count: streak })}
            </span>
          )}
        </span>
        <button
          type="button"
          onClick={sound.toggle}
          aria-pressed={!sound.muted}
          aria-label={t("sound")}
          className="text-ds-muted hover:bg-ds-canvas rounded-ds-sm inline-flex size-11 items-center justify-center"
        >
          {sound.muted ? (
            <VolumeX className="size-5" aria-hidden />
          ) : (
            <Volume2 className="size-5" aria-hidden />
          )}
        </button>
      </div>
      <QuizPath
        total={live.total}
        answers={live.answers}
        label={t("progress", { current: live.answers.length, total: live.total })}
        marker={<RankBadge tier={rank.tier} division={rank.division} size={52} />}
      />
    </>
  );

  if (session.status !== "active" || !question) {
    return (
      <>
        {header}
        <QuizResult session={session} back={back} onRestart={onRestart} restarting={restarting} />
      </>
    );
  }

  const picked = answered && {
    chosenId: answered.chosenId,
    correctId: answered.result.correct_option_id,
  };
  return (
    <>
      {header}
      <div className={cn(CARD, "flex flex-col gap-4")} data-testid="quiz-question">
        <p className="text-ds-ink text-lg leading-relaxed font-semibold text-pretty">
          {getLocalized(question.text, locale)}
        </p>
        {question.image && <QuestionImage src={question.image} className="max-h-56" />}
        <AnswerList
          options={question.options}
          answer={picked}
          pendingId={submit.isPending ? submit.variables : null}
          onChoose={(id) => submit.mutate(id)}
        />
        <div aria-live="polite" className="flex min-h-6 items-center justify-between gap-3">
          {submit.isError && (
            <p className="text-danger text-sm" role="alert">
              {t("checkError")}
            </p>
          )}
          {answered && (
            <p
              data-testid="quiz-feedback"
              className={cn(
                "text-sm font-bold",
                answered.result.correct ? "text-ds-ok-ink" : "text-danger",
              )}
            >
              {answered.result.correct ? t("correct") : t("wrong")}
              {answered.result.xp > 0 && ` ${t("plusXp", { xp: answered.result.xp })}`}
            </p>
          )}
        </div>
        {answered && (
          <Button ref={nextRef} onClick={next} data-testid="quiz-next" className="h-11">
            {answered.result.session.status === "active" ? t("next") : t("finish")}
          </Button>
        )}
      </div>
    </>
  );
}
