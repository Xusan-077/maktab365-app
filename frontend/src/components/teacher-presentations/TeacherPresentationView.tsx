"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { PdfDeckViewer } from "@/components/presentations/PdfDeckViewer";
import { ErrorState } from "@/components/layout/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { ApiError } from "@/lib/api/types";
import { teacherPresentationQueries } from "@/lib/teacher-presentations/queries";
import { teacherDeckPaths } from "@/lib/utils/routes";

/** `/teacher/presentations/[id]`: o'z taqdimotini to'liq ekranli pleerda ko'rish (proyektor uchun). */
export function TeacherPresentationView({ id }: { id: string }) {
  const t = useTranslations("teacherPresentations.view");
  const query = useQuery(teacherPresentationQueries.detail(id));
  const item = query.data;

  if (query.isPending) {
    return <Skeleton className="h-96 rounded-xl" aria-busy aria-label={t("loading")} />;
  }
  if (!item || !item.pdf_url) {
    const notFound =
      !item || (query.error instanceof ApiError && query.error.status === 404)
        ? "notFound"
        : "error";
    return (
      <ErrorState
        variant={query.isError ? notFound : "notFound"}
        standalone={false}
        onRetry={() => query.refetch()}
      />
    );
  }
  return (
    <div className="fixed inset-0 z-50 bg-black" data-testid="teacher-deck-viewer">
      <PdfDeckViewer
        src={item.pdf_url}
        pageCount={item.page_count}
        title={item.title}
        backHref={teacherDeckPaths.list()}
      />
    </div>
  );
}
