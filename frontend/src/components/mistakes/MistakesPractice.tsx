"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { ArrowRight, CircleCheckBig, CircleX, Flame, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { QuestionImage } from "@/components/games/QuestionImage";
import { AnswerList } from "@/components/topic/AnswerList";
import { Button, buttonVariants } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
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
import { cn } from "@/lib/utils/cn";
import { ROUTES } from "@/lib/utils/routes";
import { PracticeResult } from "./PracticeResult";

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
  const [score, setScore] = useState({ xp: 0, remaining: 0 });
  /** Har javob: to'g'ri yoki xato (progress bo'laklari va ketma-ketlik uchun). */
  const [marks, setMarks] = useState<boolean[]>([]);
  const question = query.data?.[index];
  const title = useScopeTitle(scope);

  const submit = useMutation({
    mutationFn: (optionId: string) => mistakesApi.answer(question!.id, optionId),
    onSuccess: (result, chosenId) => {
      setAnswered({ result, chosenId });
      setScore((value) => ({ xp: value.xp + result.xp, remaining: result.remaining }));
      setMarks((value) => [...value, result.correct]);
      void queryClient.invalidateQueries({ queryKey: mistakeQueries.summary().queryKey });
      if (result.xp) {
        void queryClient.invalidateQueries({ queryKey: quizQueries.xp().queryKey });
        void queryClient.invalidateQueries({ queryKey: ["rating"] });
      }
    },
  });

  useAnswerKeys(answered || submit.isPending ? undefined : question?.options, submit.mutate);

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
      <PracticeResult
        right={marks.filter(Boolean).length}
        total={total}
        xp={score.xp}
        remaining={score.remaining}
        items={query.data.map((item, i) => ({
          id: item.id,
          text: getLocalized(item.text, locale),
          right: marks[i] ?? false,
        }))}
        actions={
          <>
            {score.remaining > 0 && <Button onClick={onNext}>{t("again")}</Button>}
            <BackLink />
          </>
        }
      />
    );
  }

  const next = () => {
    setIndex(index + 1);
    setAnswered(null);
    submit.reset();
  };
  const streak = marks.length - 1 - marks.lastIndexOf(false);
  return (
    <>
      <header className="flex items-center gap-3">
        <Link
          href={ROUTES.cabinetMistakes}
          aria-label={t("quit")}
          className={buttonVariants({ variant: "secondary", size: "icon" })}
        >
          <X className="size-5" aria-hidden />
        </Link>
        <h1 className="text-ds-ink min-w-0 flex-1 truncate text-lg font-semibold">
          {title ?? t("allScope")}
        </h1>
        <p className="text-ds-muted flex-none text-sm font-medium tabular-nums">
          {t("progress", { current: index + 1, total })}
        </p>
      </header>
      <Segments marks={marks} total={total} current={index} />
      <div className="flex min-h-6 justify-end">
        {streak >= 2 && (
          <p className="text-ds-ink flex items-center gap-1 text-sm font-bold motion-safe:animate-[ui-pop-in_0.25s_ease-out]">
            <Flame className="text-accent-500 size-4" aria-hidden />
            {t("streak", { count: streak })}
          </p>
        )}
      </div>
      <div
        key={question.id}
        className={`${CARD} flex flex-col gap-5 motion-safe:animate-[wizard-next_0.28s_ease-out] sm:p-7`}
        data-testid="mistakes-question"
      >
        <p className="text-ds-ink text-xl leading-relaxed font-semibold text-pretty sm:text-2xl">
          {getLocalized(question.text, locale)}
        </p>
        {question.image && <QuestionImage src={question.image} className="max-h-56" />}
        <AnswerList
          large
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
        {submit.isError && (
          <p className="text-danger text-sm" role="alert">
            {t("checkError")}
          </p>
        )}
      </div>
      {/* Natija va «Keyingisi» doim ko'z oldida: mobil pastki menyu ustida yopishib turadi. */}
      <div aria-live="polite" className="sticky bottom-20 z-10 lg:bottom-4">
        {answered ? (
          <div
            className={cn(
              "rounded-ds flex flex-col gap-3 border p-3 shadow-lg motion-safe:animate-[ui-rise_0.25s_ease-out] sm:flex-row sm:items-center",
              answered.result.correct ? "border-ds-ok bg-ds-ok-bg" : "border-danger bg-danger-soft",
            )}
          >
            <Feedback result={answered.result} />
            <Button autoFocus onClick={next} data-testid="mistakes-next" size="lg">
              {index + 1 < total ? t("next") : t("finish")}
              <ArrowRight className="size-4" aria-hidden />
            </Button>
          </div>
        ) : (
          <p className="text-ds-muted hidden text-center text-sm sm:block">{t("keys")}</p>
        )}
      </div>
      {answered && <span aria-hidden className="-mt-4 scroll-mb-24" ref={revealEnd} />}
    </>
  );
}

/** Javobdan keyin sahifa oxirigacha suriladi: yopishgan panel variantlarni to'smaydi. */
function revealEnd(node: HTMLSpanElement | null) {
  node?.scrollIntoView?.({ block: "end", behavior: "smooth" });
}

/** Tanlangan fan yoki mavzu nomi (ro'yxat keshidan; mashq davomida o'zgarmaydi). */
function useScopeTitle({ subject, chapterId }: MistakeScope): string | undefined {
  const locale = useLocale() as Locale;
  const summary = mistakeQueries.summary();
  const { data } = useQuery({
    ...summary,
    queryKey: ["mistakes-scope", subject, chapterId] as unknown as typeof summary.queryKey,
    staleTime: Infinity,
    enabled: Boolean(subject || chapterId),
  });
  for (const item of data?.subjects ?? []) {
    if (item.slug === subject) return getLocalized(item.title, locale);
    const topic = item.topics.find((entry) => entry.chapter_id === chapterId);
    if (topic) return topic.title;
  }
  return undefined;
}

function Segments({ marks, total, current }: { marks: boolean[]; total: number; current: number }) {
  const t = useTranslations("mistakes");
  return (
    <div
      role="progressbar"
      aria-label={t("progress", { current: current + 1, total })}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={marks.length}
      className="flex gap-1"
    >
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={cn(
            "h-2 flex-1 rounded-full transition-colors duration-300",
            marks[i] === undefined
              ? i === current
                ? "bg-primary-600"
                : "bg-ds-line"
              : marks[i]
                ? "bg-ds-ok"
                : "bg-danger",
          )}
        />
      ))}
    </div>
  );
}

function Feedback({ result }: { result: MistakeResult }) {
  const t = useTranslations("mistakes");
  const Icon = result.correct ? CircleCheckBig : CircleX;
  return (
    <div
      className={cn(
        "flex min-w-0 flex-1 items-start gap-3 text-sm",
        result.correct ? "text-ds-ok-ink" : "text-danger-soft-foreground",
      )}
    >
      <Icon className="mt-0.5 size-6 flex-none" aria-hidden />
      <p>
        <span className="block text-base font-bold">
          {result.correct ? t("correct") : t("wrong")}
          {result.xp > 0 && ` ${t("plusXp", { xp: result.xp })}`}
        </span>
        {result.correct ? t("removed") : t("kept")}
      </p>
    </div>
  );
}

const NUMBER_KEYS = ["1", "2", "3", "4", "5", "6"];
/** Variant belgilari (A, B, C…) bilan ham tanlanadi. */
const LETTER_KEYS = ["a", "b", "c", "d", "e", "f"];
/** Shu joylarda bosilgan raqam javob emas (qidiruv, tanlagichlar). */
const TYPING = "input, textarea, select, [contenteditable], [role=listbox], [role=combobox]";

/** 1–6 yoki A–F klavishlari variantni tanlaydi (rasm oynasi ochiq bo'lsa — yo'q). */
function useAnswerKeys(
  options: readonly { id: string }[] | undefined,
  choose: (id: string) => void,
) {
  useEffect(() => {
    if (!options) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (document.querySelector("dialog[open]")) return;
      if (event.target instanceof Element && event.target.closest(TYPING)) return;
      const key = event.key.toLowerCase();
      const option = options[Math.max(NUMBER_KEYS.indexOf(key), LETTER_KEYS.indexOf(key))];
      if (option) choose(option.id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [options, choose]);
}
