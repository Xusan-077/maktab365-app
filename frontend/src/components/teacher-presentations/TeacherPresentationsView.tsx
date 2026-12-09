"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Presentation, Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import { ErrorState } from "@/components/layout/ErrorState";
import { PageHeader } from "@/components/layout/PageHeader";
import { PAGE_STACK } from "@/components/layout/containers";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { useDeleteTeacherPresentation } from "@/hooks/useTeacherPresentationMutations";
import { useToast } from "@/hooks/useToast";
import { teacherPresentationQueries } from "@/lib/teacher-presentations/queries";
import type { TeacherPresentation } from "@/lib/teacher-presentations/types";
import { DeleteTeacherPresentationDialog } from "./DeleteTeacherPresentationDialog";
import { TeacherPresentationCard } from "./TeacherPresentationCard";
import { UploadPresentationDialog } from "./UploadPresentationDialog";

const GRID = "grid gap-4 sm:grid-cols-2 xl:grid-cols-3";

/** «Taqdimotlarim»: ustozning o'z PDF taqdimotlari, yuklash, ochish va o'chirish. */
export function TeacherPresentationsView() {
  const t = useTranslations("teacherPresentations");
  const { toast } = useToast();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [toDelete, setToDelete] = useState<TeacherPresentation | null>(null);
  const list = useQuery(teacherPresentationQueries.list());
  const remove = useDeleteTeacherPresentation();

  const uploadButton = (
    <Button onClick={() => setUploadOpen(true)} data-testid="upload-presentation">
      <Upload className="size-4" aria-hidden />
      {t("list.upload")}
    </Button>
  );

  function confirmDelete() {
    if (!toDelete) return;
    remove.mutate(toDelete.id, {
      onSuccess: () => toast({ variant: "success", title: t("delete.done") }),
      onError: () => toast({ variant: "error", title: t("delete.failed") }),
    });
    setToDelete(null);
  }

  return (
    <div className={PAGE_STACK}>
      <PageHeader
        title={t("list.title")}
        description={t("list.description")}
        action={list.data && list.data.length > 0 ? uploadButton : undefined}
      />

      {list.isPending ? (
        <div className={GRID} aria-busy aria-label={t("list.loading")}>
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} className="h-40 rounded-xl" />
          ))}
        </div>
      ) : !list.data ? (
        <ErrorState variant="error" standalone={false} onRetry={() => list.refetch()} />
      ) : list.data.length === 0 ? (
        <EmptyState icon={Presentation} action={uploadButton}>
          <strong className="text-foreground block text-base">{t("list.emptyTitle")}</strong>
          {t("list.emptyHint")}
        </EmptyState>
      ) : (
        <ul className={GRID}>
          {list.data.map((item) => (
            <li key={item.id} className="flex">
              <TeacherPresentationCard
                item={item}
                pending={remove.isPending && remove.variables === item.id}
                onDelete={setToDelete}
              />
            </li>
          ))}
        </ul>
      )}

      <UploadPresentationDialog open={uploadOpen} onOpenChange={setUploadOpen} />
      <DeleteTeacherPresentationDialog
        title={toDelete?.title ?? null}
        onCancel={() => setToDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
