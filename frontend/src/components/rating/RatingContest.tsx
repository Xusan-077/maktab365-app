"use client";

import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { Trophy } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button, buttonVariants } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { Link } from "@/lib/i18n/navigation";
import { ratingQueries, type Rating } from "@/lib/rating/api";
import { ratingHref, ratingParams } from "@/lib/rating/url";
import { RatingCrumbs } from "./RatingCrumbs";
import { RatingMe } from "./RatingMe";
import { RatingRows } from "./RatingRows";

/** «Bellashuv»: viloyat → tuman → maktab → sinf → o'quvchilar. Bosqich URL'da. */
export function RatingContest({ base }: { base: string }) {
  const t = useTranslations("rating");
  const search = useSearchParams();
  const params = ratingParams(new URLSearchParams(search.toString()));
  const period = params.period ?? "month";
  const { data, isPending, refetch } = useQuery(ratingQueries.list(params));

  if (isPending) return <Skeleton className="h-96 w-full rounded-xl" />;
  if (!data) {
    return (
      <EmptyState
        icon={Trophy}
        action={<Button onClick={() => void refetch()}>{t("retry")}</Button>}
      >
        {t("loadError")}
      </EmptyState>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      {data.me && <RatingMe base={base} period={period} me={data.me} />}
      <RatingCrumbs base={base} period={period} path={data.path} grade={params} />
      {data.count === 0 ? (
        <EmptyState icon={Trophy}>{t("empty")}</EmptyState>
      ) : (
        <RatingRows base={base} data={data} />
      )}
      <Pages base={base} data={data} />
    </div>
  );
}

function Pages({ base, data }: { base: string; data: Rating }) {
  const t = useTranslations("rating");
  const search = useSearchParams();
  const pages = Math.ceil(data.count / data.page_size);
  if (pages <= 1) return null;

  const href = (page: number) => {
    const query = new URLSearchParams(search.toString());
    if (page > 1) query.set("sahifa", String(page));
    else query.delete("sahifa");
    return query.size ? `${base}?${query}` : ratingHref(base, data.period);
  };
  const link = (page: number, label: string) =>
    page < 1 || page > pages ? (
      <span />
    ) : (
      <Link href={href(page)} className={buttonVariants({ variant: "secondary", size: "sm" })}>
        {label}
      </Link>
    );

  return (
    <nav aria-label={t("pagination")} className="flex items-center justify-between gap-3">
      {link(data.page - 1, t("prev"))}
      <p className="text-muted text-sm">{t("pageOf", { page: data.page, pages })}</p>
      {link(data.page + 1, t("next"))}
    </nav>
  );
}
