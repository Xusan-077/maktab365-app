"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Gamepad2, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { ErrorState } from "@/components/layout/ErrorState";
import { PageHeader } from "@/components/layout/PageHeader";
import { PAGE_STACK } from "@/components/layout/containers";
import { buttonVariants } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { useDeleteTeacherGame } from "@/hooks/useTeacherGameMutations";
import { useToast } from "@/hooks/useToast";
import { Link } from "@/lib/i18n/navigation";
import { teacherGameQueries } from "@/lib/teacher-games/queries";
import type { TeacherGameSummary } from "@/lib/teacher-games/types";
import { teacherGamePaths } from "@/lib/utils/routes";
import { DeleteTeacherGameDialog } from "./DeleteTeacherGameDialog";
import { TeacherGameCard } from "./TeacherGameCard";

const GRID = "grid gap-4 sm:grid-cols-2 xl:grid-cols-3";

function NewGameLink() {
  const t = useTranslations("teacherGames.list");
  return (
    <Link href={teacherGamePaths.create()} className={buttonVariants()}>
      <Plus className="size-4" aria-hidden />
      {t("new")}
    </Link>
  );
}

/** "O'yinlarim": ustozning o'z o'yinlari kartochkalari (admin o'yinlari bu yerda chiqmaydi). */
export function TeacherGamesView() {
  const t = useTranslations("teacherGames");
  const { toast } = useToast();
  const [toDelete, setToDelete] = useState<TeacherGameSummary | null>(null);
  const list = useQuery(teacherGameQueries.list());
  const remove = useDeleteTeacherGame();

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
        action={list.data && list.data.length > 0 ? <NewGameLink /> : undefined}
      />

      {list.isPending ? (
        <div className={GRID} aria-busy aria-label={t("list.loading")}>
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} className="h-48 rounded-xl" />
          ))}
        </div>
      ) : !list.data ? (
        // Yangilash xato bersa ham, avvalgi kartalar (masalan, o'chirish rollback'i) yo'qolmaydi.
        <ErrorState variant="error" standalone={false} onRetry={() => list.refetch()} />
      ) : list.data.length === 0 ? (
        <EmptyState icon={Gamepad2} action={<NewGameLink />}>
          <strong className="text-foreground block text-base">{t("list.emptyTitle")}</strong>
          {t("list.emptyHint")}
        </EmptyState>
      ) : (
        <ul className={GRID}>
          {list.data.map((game) => (
            <li key={game.id} className="flex">
              <TeacherGameCard
                game={game}
                pending={remove.isPending && remove.variables === game.id}
                onDelete={setToDelete}
              />
            </li>
          ))}
        </ul>
      )}

      <DeleteTeacherGameDialog
        title={toDelete?.title ?? null}
        onCancel={() => setToDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
