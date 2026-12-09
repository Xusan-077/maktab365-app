"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ErrorState } from "@/components/layout/ErrorState";
import { PageHeader } from "@/components/layout/PageHeader";
import { PAGE_STACK } from "@/components/layout/containers";
import { Skeleton } from "@/components/ui/Skeleton";
import { ApiError } from "@/lib/api/types";
import { newTeacherGameValues, teacherGameToFormValues } from "@/lib/teacher-games/form";
import { teacherGameQueries } from "@/lib/teacher-games/queries";
import { TeacherGameForm } from "./TeacherGameForm";

/** `/ustoz/oyinlarim/yangi` (id yo'q) va `/ustoz/oyinlarim/[id]/tahrirlash`. */
export function TeacherGameFormView({ gameId }: { gameId?: string }) {
  const t = useTranslations("teacherGames.form");
  const game = useQuery({ ...teacherGameQueries.detail(gameId ?? ""), enabled: Boolean(gameId) });
  const initial = useMemo(
    () => (game.data ? teacherGameToFormValues(game.data) : newTeacherGameValues()),
    [game.data],
  );

  return (
    <div className={PAGE_STACK}>
      <PageHeader title={t(gameId ? "editTitle" : "newTitle")} description={t("lead")} />
      {gameId && game.isPending ? (
        <div className="flex flex-col gap-4" aria-busy aria-label={t("loading")}>
          <Skeleton className="h-48 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      ) : gameId && game.isError ? (
        <ErrorState
          variant={
            game.error instanceof ApiError && game.error.status === 404 ? "notFound" : "error"
          }
          standalone={false}
          onRetry={() => game.refetch()}
        />
      ) : (
        // `key` — boshqa o'yin ochilganda forma boshidan qurilsin.
        <TeacherGameForm key={gameId ?? "new"} initial={initial} gameId={gameId} />
      )}
    </div>
  );
}
