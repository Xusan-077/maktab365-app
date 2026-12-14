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
import { parseGradeParam } from "@/lib/pdf/grade-groups";
import { pdfQueries } from "@/lib/pdf-books/queries";
import { ROUTES } from "@/lib/utils/routes";
import { GRADES } from "@/types/catalog";
import { EmptyText } from "./Panel";
import { StudentGradeGate } from "./StudentGradeGate";

const GRID = "grid grid-cols-2 gap-x-5 gap-y-8 min-[560px]:grid-cols-3 xl:grid-cols-4";
const SIZES = "(min-width: 1280px) 190px, (min-width: 560px) 30vw, 45vw";
const ROW = "flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0";

/**
 * O'quvchi paneli «Darsliklar»: sinf, fan, kitob. Standart — o'quvchining o'z sinfi; kitob —
 * mundarija xaritasiga. Tanlov URL'da (`?sinf=&fan=`).
 */
export function GradeTextbooks() {
  const t = useTranslations("studentMap.textbooks");
  return (
    <StudentGradeGate title={t("title")} noGrade={t("noGrade")}>
      {(grade) => <GradeBooks ownGrade={grade} />}
    </StudentGradeGate>
  );
}

function GradeBooks({ ownGrade }: { ownGrade: number }) {
  const t = useTranslations("studentMap.textbooks");
  const tg = useTranslations("onboarding");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const params = useSearchParams();
  const grade = parseGradeParam(params.get("sinf") ?? "") ?? ownGrade;
  const subjects = useQuery(pdfQueries.subjects(grade));
  const books = useQuery(pdfQueries.list({ grade, pageSize: 100 }));
  const fan = params.get("fan");
  const shown = books.data?.results.filter((book) => !fan || book.subject === fan) ?? [];

  const select = (nextGrade: number, subject: string | null) => {
    const query = new URLSearchParams();
    if (nextGrade !== ownGrade) query.set("sinf", String(nextGrade));
    if (subject) query.set("fan", subject);
    const text = query.toString();
    router.replace(`${ROUTES.cabinetTextbooks}${text ? `?${text}` : ""}`, { scroll: false });
  };

  return (
    <div className={PAGE_STACK}>
      <PageHeader title={t("title")} description={t("lead", { grade })} />
      <div className="flex flex-col gap-3">
        <div role="group" aria-label={t("gradeLabel")} className={ROW}>
          {GRADES.map((value) => (
            <Chip
              key={value}
              selected={value === grade}
              onClick={() => select(value, null)}
              className="shrink-0 tabular-nums"
            >
              {tg("gradeOption", { grade: value })}
            </Chip>
          ))}
        </div>
        {Boolean(subjects.data?.length) && (
          <div role="group" aria-label={t("subjectLabel")} className={ROW}>
            <Chip selected={!fan} onClick={() => select(grade, null)} className="shrink-0">
              {t("allSubjects")}
            </Chip>
            {subjects.data?.map((subject) => (
              <Chip
                key={subject.slug}
                selected={subject.slug === fan}
                onClick={() => select(grade, subject.slug)}
                className="shrink-0"
              >
                {getLocalized(subject.title, locale)}
              </Chip>
            ))}
          </div>
        )}
      </div>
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
