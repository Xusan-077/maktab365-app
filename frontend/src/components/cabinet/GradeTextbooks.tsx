"use client";

import { useQuery } from "@tanstack/react-query";
import { BookOpen } from "lucide-react";
import { useTranslations } from "next-intl";
import { PageHeader } from "@/components/layout/PageHeader";
import { PAGE_STACK } from "@/components/layout/containers";
import { BookCard } from "@/components/site/BookCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { pdfQueries } from "@/lib/pdf-books/queries";
import { EmptyText } from "./Panel";
import { StudentGradeGate } from "./StudentGradeGate";

const GRID = "grid grid-cols-2 gap-x-5 gap-y-8 min-[560px]:grid-cols-3 xl:grid-cols-4";
const SIZES = "(min-width: 1280px) 190px, (min-width: 560px) 30vw, 45vw";

/** O'quvchi paneli «Darsliklar»: faqat o'quvchining sinfi, filtrsiz; kitob — mundarija xaritasiga. */
export function GradeTextbooks() {
  const t = useTranslations("studentMap.textbooks");
  return (
    <StudentGradeGate title={t("title")} noGrade={t("noGrade")}>
      {(grade) => <GradeBooks grade={grade} />}
    </StudentGradeGate>
  );
}

function GradeBooks({ grade }: { grade: number }) {
  const t = useTranslations("studentMap.textbooks");
  const books = useQuery(pdfQueries.list({ grade, pageSize: 100 }));

  return (
    <div className={PAGE_STACK}>
      <PageHeader title={t("title")} description={t("lead", { grade })} />
      {books.isPending ? (
        <Skeleton className="h-72 w-full rounded-xl" />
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
