"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CircleCheckBig, Play, RotateCcw, Sparkles } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { PageHeader } from "@/components/layout/PageHeader";
import { PAGE_STACK } from "@/components/layout/containers";
import { CountUp } from "@/components/rank/rank-ui";
import { Button, buttonVariants } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { subjectTone } from "@/lib/games/subject-tone";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { Link } from "@/lib/i18n/navigation";
import { mistakeQueries, practicePath, type MistakeSummary } from "@/lib/mistakes/api";
import { ROUTES } from "@/lib/utils/routes";

const STEPS = [
  { icon: RotateCcw, key: "howAnswer" },
  { icon: CircleCheckBig, key: "howRemove" },
  { icon: Sparkles, key: "howXp" },
] as const;

/** «Mening xatolarim»: nechta xato kutyapti, fan va mavzu bo'yicha mashq. */
export function MistakesView() {
  const t = useTranslations("mistakes");
  const query = useQuery(mistakeQueries.summary());
  const data = query.data;

  return (
    <div className={PAGE_STACK}>
      <PageHeader title={t("title")} description={t("lead")} />
      {query.isPending ? (
        <Skeleton className="h-44 w-full rounded-xl" />
      ) : !data ? (
        <EmptyState
          icon={CircleCheckBig}
          action={<Button onClick={() => void query.refetch()}>{t("retry")}</Button>}
        >
          {t("loadError")}
        </EmptyState>
      ) : data.total === 0 ? (
        <EmptyState
          icon={CircleCheckBig}
          action={
            <Link href={ROUTES.cabinetTextbooks} className={buttonVariants()}>
              {t("toTextbooks")}
            </Link>
          }
        >
          {t("empty")}
        </EmptyState>
      ) : (
        <>
          <Hero total={data.total} />
          <Subjects data={data} />
        </>
      )}
    </div>
  );
}

function Hero({ total }: { total: number }) {
  const t = useTranslations("mistakes");
  return (
    <section className="bg-primary-600 rounded-ds-lg flex flex-col gap-5 p-5 text-white shadow-lg sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <CountUp value={total} className="text-6xl font-bold tracking-tight" />
          <div>
            <h2 className="text-lg font-semibold" data-testid="mistakes-total">
              {t("heroTitle", { count: total })}
            </h2>
            <p className="text-sm text-white/80">{t("heroRounds")}</p>
          </div>
        </div>
        <Link href={practicePath()} className={buttonVariants({ variant: "accent", size: "lg" })}>
          <Play className="size-4" aria-hidden />
          {t("practiceAll")}
        </Link>
      </div>
      <ol className="grid gap-2 border-t border-white/25 pt-4 text-sm sm:grid-cols-3">
        {STEPS.map(({ icon: Icon, key }) => (
          <li key={key} className="flex items-center gap-2">
            <Icon className="size-4 flex-none" aria-hidden />
            {t(key)}
          </li>
        ))}
      </ol>
    </section>
  );
}

function Subjects({ data }: { data: MistakeSummary }) {
  const t = useTranslations("mistakes");
  const locale = useLocale() as Locale;
  const [picked, setPicked] = useState<string | null>(null);
  // Tanlangan fan ishlab bo'lingan bo'lsa — hammasi ko'rsatiladi.
  const active = data.subjects.some((subject) => subject.slug === picked) ? picked : null;
  const shown = data.subjects.filter((subject) => !active || subject.slug === active);

  return (
    <div className="flex flex-col gap-4">
      {data.subjects.length > 1 && (
        <div role="group" aria-label={t("filterLabel")} className="flex flex-wrap gap-2">
          <Chip selected={!active} onClick={() => setPicked(null)}>
            {t("filterAll")}
          </Chip>
          {data.subjects.map((subject) => (
            <Chip
              key={subject.slug}
              selected={active === subject.slug}
              onClick={() => setPicked(subject.slug)}
            >
              {getLocalized(subject.title, locale)}
              <span className="tabular-nums">{subject.count}</span>
            </Chip>
          ))}
        </div>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {shown.map((subject) => (
          <section
            key={subject.slug}
            data-subject-tone={subjectTone(subject.slug)}
            className="border-border bg-surface rounded-ds-lg flex flex-col gap-3 border p-4 motion-safe:animate-[ui-rise_0.3s_ease-out] sm:p-5"
          >
            <div className="flex items-center gap-3">
              <span className="flex size-12 flex-none items-center justify-center rounded-2xl bg-[var(--subject-soft)] text-lg font-bold text-[var(--subject-ink)] tabular-nums">
                {subject.count}
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-lg font-semibold">
                  {getLocalized(subject.title, locale)}
                </h2>
                <p className="text-muted text-xs">{t("total", { count: subject.count })}</p>
              </div>
              <Link
                href={practicePath({ subject: subject.slug })}
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                <Play className="size-4" aria-hidden />
                {t("start")}
                <span className="sr-only">: {getLocalized(subject.title, locale)}</span>
              </Link>
            </div>
            <ul className="flex flex-col gap-2">
              {subject.topics.map((topic) => (
                <li key={topic.chapter_id}>
                  <Link
                    href={practicePath({ chapterId: topic.chapter_id })}
                    className="group border-border hover:bg-subtle flex min-h-16 items-center gap-3 rounded-xl border px-3.5 py-2.5 transition-colors hover:border-[var(--subject)]"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 text-sm font-medium break-words">
                        {topic.title}
                      </span>
                      <span className="text-muted text-xs">
                        {t("grade", { grade: topic.grade })} · {t("total", { count: topic.count })}
                      </span>
                      <span
                        aria-hidden
                        className="bg-subtle mt-1.5 block h-1.5 overflow-hidden rounded-full"
                      >
                        <span
                          className="block h-full origin-left rounded-full bg-[var(--subject)] motion-safe:animate-[score-fill_0.7s_ease-out_both]"
                          style={{ transform: `scaleX(${topic.count / subject.count})` }}
                        />
                      </span>
                    </span>
                    <ArrowRight
                      className="text-muted size-4 flex-none transition-transform group-hover:translate-x-1"
                      aria-hidden
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
