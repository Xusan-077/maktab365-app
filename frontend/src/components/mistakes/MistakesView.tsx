"use client";

import { useQuery } from "@tanstack/react-query";
import { CircleCheckBig } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { PageHeader } from "@/components/layout/PageHeader";
import { PAGE_STACK } from "@/components/layout/containers";
import { Panel } from "@/components/cabinet/Panel";
import { Button, buttonVariants } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { Link } from "@/lib/i18n/navigation";
import { mistakeQueries, practicePath } from "@/lib/mistakes/api";
import { ROUTES } from "@/lib/utils/routes";

/** «Mening xatolarim»: fan va mavzu bo'yicha; har biridan mashq boshlanadi. */
export function MistakesView() {
  const t = useTranslations("mistakes");
  const locale = useLocale() as Locale;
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
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-muted text-sm" data-testid="mistakes-total">
              {t("total", { count: data.total })}
            </p>
            <Link href={practicePath()} className={buttonVariants({ size: "lg" })}>
              {t("practiceAll")}
            </Link>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {data.subjects.map((subject) => (
              <Panel
                key={subject.slug}
                title={getLocalized(subject.title, locale)}
                note={t("total", { count: subject.count })}
                footer={
                  <Link
                    href={practicePath({ subject: subject.slug })}
                    className="text-link inline-flex min-h-11 items-center font-semibold hover:underline"
                  >
                    {t("practiceSubject")}
                  </Link>
                }
              >
                <ul className="flex flex-col gap-2">
                  {subject.topics.map((topic) => (
                    <li key={topic.chapter_id}>
                      <Link
                        href={practicePath({ chapterId: topic.chapter_id })}
                        className="border-border hover:bg-subtle flex min-h-14 items-center justify-between gap-3 rounded-lg border px-3.5 py-2 transition-colors"
                      >
                        <span className="min-w-0">
                          <span className="line-clamp-2 text-sm font-medium break-words">
                            {topic.title}
                          </span>
                          <span className="text-muted text-xs">
                            {t("grade", { grade: topic.grade })}
                          </span>
                        </span>
                        <span className="text-muted flex-none text-sm tabular-nums">
                          {topic.count}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Panel>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
