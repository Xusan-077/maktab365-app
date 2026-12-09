"use client";

import { Gamepad2, Pencil, Play, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonVariants } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import type { Locale } from "@/lib/i18n/config";
import { Link } from "@/lib/i18n/navigation";
import type { TeacherGameSummary } from "@/lib/teacher-games/types";
import { formatDate } from "@/lib/utils/format-date";
import { teacherGamePaths } from "@/lib/utils/routes";

interface Props {
  game: TeacherGameSummary;
  /** O'chirilmoqda: harakatlar o'chiq. */
  pending: boolean;
  onDelete: (game: TeacherGameSummary) => void;
}

export function TeacherGameCard({ game, pending, onDelete }: Props) {
  const t = useTranslations("teacherGames.card");
  const locale = useLocale() as Locale;

  return (
    <Card className="flex h-full w-full flex-col gap-4" aria-busy={pending || undefined}>
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className="bg-primary-soft text-primary-soft-foreground flex size-12 shrink-0 items-center justify-center rounded-xl"
        >
          <Gamepad2 className="size-6" />
        </span>
        <div className="min-w-0">
          <CardTitle className="text-balance break-words">{game.title}</CardTitle>
          <p className="text-muted mt-1 text-xs">
            {t("created", { date: formatDate(game.created_at, locale, "date") })}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <Badge>{t("meta", { count: game.question_count })}</Badge>
      </div>

      <div className="mt-auto flex flex-wrap gap-2">
        <Link
          href={teacherGamePaths.play(game.id)}
          aria-disabled={pending}
          className={buttonVariants({ size: "sm" })}
        >
          <Play className="size-4" aria-hidden />
          {t("play")}
        </Link>
        <Link
          href={teacherGamePaths.edit(game.id)}
          aria-disabled={pending}
          className={buttonVariants({ variant: "secondary", size: "sm" })}
        >
          <Pencil className="size-4" aria-hidden />
          {t("edit")}
        </Link>
        <Button
          variant="ghost"
          size="sm"
          disabled={pending}
          onClick={() => onDelete(game)}
          aria-label={t("deleteLabel", { title: game.title })}
        >
          <Trash2 className="size-4" aria-hidden />
          {t("delete")}
        </Button>
      </div>
    </Card>
  );
}
