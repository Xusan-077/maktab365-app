"use client";

import { useQuery } from "@tanstack/react-query";
import { BookOpen, GraduationCap } from "lucide-react";
import { useTranslations } from "next-intl";
import { PageHeader } from "@/components/layout/PageHeader";
import { PAGE_STACK } from "@/components/layout/containers";
import { BookCard } from "@/components/site/BookCard";
import { buttonVariants } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { useMe } from "@/hooks/useMe";
import { Link } from "@/lib/i18n/navigation";
import { pdfQueries } from "@/lib/pdf-books/queries";
import { ROUTES } from "@/lib/utils/routes";
import { EmptyText } from "./Panel";

const GRID = "grid grid-cols-2 gap-x-5 gap-y-8 min-[560px]:grid-cols-3 xl:grid-cols-4";
const SIZES = "(min-width: 1280px) 190px, (min-width: 560px) 30vw, 45vw";

/** O'quvchi paneli «Darsliklar»: faqat o'quvchining sinfi, filtrsiz; kitob — mundarija xaritasiga. */
export function GradeTextbooks() {
  const t = useTranslations("studentMap.textbooks");
  const me = useMe();
  const grade = me.data?.role === "student" ? (me.data.grade ?? null) : null;
  const books = useQuery({
    ...pdfQueries.list({ grade: grade ?? undefined, pageSize: 100 }),
    enabled: grade !== null,
  });

  return (
    <div className={PAGE_STACK}>
      <PageHeader
        title={t("title")}
        description={grade === null ? undefined : t("lead", { grade })}
      />
      {me.isPending || (grade !== null && books.isPending) ? (
        <Skeleton className="h-72 w-full rounded-xl" />
      ) : grade === null ? (
        <EmptyState
          icon={GraduationCap}
          action={
            <Link href={ROUTES.settings} className={buttonVariants({ variant: "secondary" })}>
              {t("setGrade")}
            </Link>
          }
        >
          {t("noGrade")}
        </EmptyState>
      ) : books.isError ? (
        <EmptyText>{t("loadError")}</EmptyText>
      ) : books.data?.results.length ? (
        <ul className={GRID} data-testid="grade-textbooks">
          {books.data.results.map((book, index) => (
            <li key={book.id}>
              <BookCard book={book} base="kabinet" priority={index < 4} sizes={SIZES} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={BookOpen}>{t("empty", { grade })}</EmptyState>
      )}
    </div>
  );
}
