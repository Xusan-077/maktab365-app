"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Gamepad2, Maximize, Play } from "lucide-react";
import { useTranslations } from "next-intl";
import { GameStartModal } from "@/components/games/GameStartModal";
import { ErrorState } from "@/components/layout/ErrorState";
import { PageHeader } from "@/components/layout/PageHeader";
import { PAGE_STACK } from "@/components/layout/containers";
import { Button, buttonVariants } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { ApiError } from "@/lib/api/types";
import { teacherGameTopic } from "@/lib/games/teacher";
import { Link } from "@/lib/i18n/navigation";
import { teacherGameQueries } from "@/lib/teacher-games/queries";
import { teacherGamePaths } from "@/lib/utils/routes";

/**
 * `/teacher/my-games/[id]/play`: o'yin kartasi va «O'ynash» — admin o'yinlaridagi bir xil modal
 * (jamoalar, savollar soni) ochiladi, so'ng to'liq ekranli o'yin sahnasi (`/games/teacher~…`).
 */
export function TeacherGamePlayView({ gameId }: { gameId: string }) {
  const t = useTranslations("teacherGames.play");
  const query = useQuery(teacherGameQueries.detail(gameId));
  const [open, setOpen] = useState(true);

  const game = query.data;
  const topic = game
    ? teacherGameTopic({
        id: game.id,
        title: game.title,
        question_count: game.questions.length,
      })
    : null;

  return (
    <div className={PAGE_STACK}>
      <PageHeader title={t("title")} description={t("lead")} />
      {query.isPending ? (
        <Skeleton className="h-48 rounded-xl" aria-busy aria-label={t("loading")} />
      ) : !game || !topic ? (
        <ErrorState
          variant={
            query.error instanceof ApiError && query.error.status === 404 ? "notFound" : "error"
          }
          standalone={false}
          onRetry={() => query.refetch()}
        />
      ) : (
        <Card className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <span
            aria-hidden
            className="bg-primary-soft text-primary-soft-foreground flex size-16 shrink-0 items-center justify-center rounded-2xl"
          >
            <Gamepad2 className="size-8" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-semibold text-balance break-words">{game.title}</h2>
            <p className="text-muted mt-1 text-sm">
              {t("questions", { count: game.questions.length })} · {t("formatsHint")}
            </p>
            <p className="text-muted mt-2 flex items-center gap-1.5 text-sm">
              <Maximize className="size-4 shrink-0" aria-hidden />
              {t("fullscreenHint")}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href={teacherGamePaths.list()}
              className={buttonVariants({ variant: "ghost", size: "lg" })}
            >
              <ArrowLeft className="size-4" aria-hidden />
              {t("back")}
            </Link>
            <Button size="lg" onClick={() => setOpen(true)} data-testid="teacher-game-start">
              <Play className="size-4" aria-hidden />
              {t("start")}
            </Button>
          </div>
          <GameStartModal topic={open ? topic : null} onClose={() => setOpen(false)} />
        </Card>
      )}
    </div>
  );
}
