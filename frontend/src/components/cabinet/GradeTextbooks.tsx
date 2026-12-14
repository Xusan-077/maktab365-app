"use client";

import { useQuery } from "@tanstack/react-query";
import { BookOpen } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { PageHeader } from "@/components/layout/PageHeader";
import { PAGE_STACK } from "@/components/layout/containers";
import { BookCard } from "@/components/site/BookCard";
import { Chip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { useRouter } from "@/lib/i18n/navigation";
import { pdfQueries } from "@/lib/pdf-books/queries";
import { ROUTES } from "@/lib/utils/routes";
import { EmptyText } from "./Panel";
import { StudentGradeGate } from "./StudentGradeGate";

const GRID = "grid grid-cols-2 gap-x-5 gap-y-8 min-[560px]:grid-cols-3 xl:grid-cols-4";
const SIZES = "(min-width: 1280px) 190px, (min-width: 560px) 30vw, 45vw";
const ROW = "flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0";

/**
 * O'quvchi paneli «Darsliklar»: faqat o'quvchining o'z sinfi; fan bo'yicha saralash URL'da
 * (`?fan=`), kitob — mundarija xaritasiga.
 */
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
  const locale = useLocale() as Locale;
  const router = useRouter();
  const params = useSearchParams();
  const subjects = useQuery(pdfQueries.subjects(grade));
  const books = useQuery(pdfQueries.list({ grade, pageSize: 100 }));
  const fan = params.get("fan");
  const shown = books.data?.results.filter((book) => !fan || book.subject === fan) ?? [];

  const select = (subject: string | null) => {
    const query = subject ? `?${new URLSearchParams({ fan: subject })}` : "";
    router.replace(`${ROUTES.cabinetTextbooks}${query}`, { scroll: false });
  };

  return (
    <div className={PAGE_STACK}>
      <PageHeader title={t("title")} description={t("lead", { grade })} />
      {Boolean(subjects.data?.length) && (
        <div role="group" aria-label={t("subjectLabel")} className={ROW}>
          <Chip selected={!fan} onClick={() => select(null)} className="shrink-0">
            {t("allSubjects")}
          </Chip>
          {subjects.data?.map((subject) => (
            <Chip
              key={subject.slug}
              selected={subject.slug === fan}
              onClick={() => select(subject.slug)}
              className="shrink-0"
            >
              {getLocalized(subject.title, locale)}
            </Chip>
          ))}
        </div>
      )}
      {books.isPending ? (
        <Skeleton className="h-72 w-full rounded-xl" />
      ) : books.isError ? (
        <EmptyText>{t("loadError")}</EmptyText>
      ) : shown.length ? (
        <ul className={GRID} data-testid="grade-textbooks">
          {shown.map((book, index) => (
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
