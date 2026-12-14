"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { CircleCheckBig } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { QuestionImage } from "@/components/games/QuestionImage";
import { AnswerList } from "@/components/topic/AnswerList";
import { Button, buttonVariants } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Skeleton } from "@/components/ui/Skeleton";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { Link } from "@/lib/i18n/navigation";
import {
  mistakeQueries,
  mistakesApi,
  type MistakeResult,
  type MistakeScope,
} from "@/lib/mistakes/api";
import { quizQueries } from "@/lib/quiz/api";
import { ROUTES } from "@/lib/utils/routes";

const CARD = "border-ds-line bg-ds-surface rounded-3xl border p-5";

/** Xatolar ustida ishlash: jonsiz, bir martada ko'pi bilan 10 savol. */
export function MistakesPractice() {
  const params = useSearchParams();
  const scope: MistakeScope = {
    subject: params.get("fan") ?? undefined,
    chapterId: params.get("mavzu") ?? undefined,
  };
  const [round, setRound] = useState(0);
  return <Round key={round} scope={scope} round={round} onNext={() => setRound(round + 1)} />;
}

function BackLink() {
  const t = useTranslations("mistakes");
  return (
    <Link href={ROUTES.cabinetMistakes} className={buttonVariants({ variant: "secondary" })}>
      {t("back")}
    </Link>
  );
}

interface Answered {
  result: MistakeResult;
  chosenId: string;
}

function Round({
  scope,
  round,
  onNext,
}: {
  scope: MistakeScope;
  round: number;
  onNext: () => void;
}) {
  const t = useTranslations("mistakes");
  const locale = useLocale() as Locale;
  const queryClient = useQueryClient();
  const query = useQuery(mistakeQueries.practice(scope, round));
  const [index, setIndex] = useState(0);
  const [answered, setAnswered] = useState<Answered | null>(null);
  const [score, setScore] = useState({ right: 0, xp: 0, remaining: 0 });
  const question = query.data?.[index];

  const submit = useMutation({
    mutationFn: (optionId: string) => mistakesApi.answer(question!.id, optionId),
    onSuccess: (result, chosenId) => {
      setAnswered({ result, chosenId });
      setScore((value) => ({
        right: value.right + Number(result.correct),
        xp: value.xp + result.xp,
        remaining: result.remaining,
      }));
      void queryClient.invalidateQueries({ queryKey: mistakeQueries.summary().queryKey });
      if (result.xp) {
        void queryClient.invalidateQueries({ queryKey: quizQueries.xp().queryKey });
        void queryClient.invalidateQueries({ queryKey: ["rating"] });
      }
    },
  });

  if (query.isPending) return <Skeleton className="h-96 w-full rounded-3xl" />;
  if (query.isError) {
    return (
      <EmptyState
        icon={CircleCheckBig}
        action={<Button onClick={() => void query.refetch()}>{t("retry")}</Button>}
      >
        {t("loadError")}
      </EmptyState>
    );
  }
  const total = query.data.length;
  if (total === 0) {
    return (
      <EmptyState icon={CircleCheckBig} action={<BackLink />}>
        {t("empty")}
      </EmptyState>
    );
  }
  if (!question) {
    return (
      <section
        className={`${CARD} flex flex-col items-center gap-3 text-center`}
        aria-live="polite"
      >
        <h2 className="text-ds-ink text-2xl font-medium">{t("doneTitle")}</h2>
        <p className="text-ds-ink" data-testid="mistakes-score">
          {t("score", { right: score.right, total })}
          {score.xp > 0 && ` ${t("plusXp", { xp: score.xp })}`}
        </p>
        <p className="text-ds-muted text-sm">{t("remaining", { count: score.remaining })}</p>
        <div className="flex flex-wrap justify-center gap-2">
          {score.remaining > 0 && <Button onClick={onNext}>{t("again")}</Button>}
          <BackLink />
        </div>
      </section>
    );
  }

  const next = () => {
    setIndex(index + 1);
    setAnswered(null);
    submit.reset();
  };
  return (
    <>
      <ProgressBar value={index} max={total} label={t("progress", { current: index + 1, total })} />
      <p className="text-ds-muted text-sm tabular-nums">
        {t("progress", { current: index + 1, total })}
      </p>
      <div className={`${CARD} flex flex-col gap-4`} data-testid="mistakes-question">
        <p className="text-ds-ink text-lg leading-relaxed font-semibold text-pretty">
          {getLocalized(question.text, locale)}
        </p>
        {question.image && <QuestionImage src={question.image} className="max-h-56" />}
        <AnswerList
          options={question.options}
          answer={
            answered && {
              chosenId: answered.chosenId,
              correctId: answered.result.correct_option_id,
            }
          }
          pendingId={submit.isPending ? submit.variables : null}
          onChoose={(id) => submit.mutate(id)}
        />
        <div aria-live="polite" className="min-h-6">
          {submit.isError && (
            <p className="text-danger text-sm" role="alert">
              {t("checkError")}
            </p>
          )}
          {answered && (
            <p
              className={`text-sm font-bold ${answered.result.correct ? "text-ds-ok-ink" : "text-danger"}`}
            >
              {answered.result.correct ? t("correct") : t("wrong")}
              {answered.result.xp > 0 && ` ${t("plusXp", { xp: answered.result.xp })}`}
            </p>
          )}
        </div>
        {answered && (
          <Button autoFocus onClick={next} data-testid="mistakes-next" className="h-11">
            {index + 1 < total ? t("next") : t("finish")}
          </Button>
        )}
      </div>
    </>
  );
}
