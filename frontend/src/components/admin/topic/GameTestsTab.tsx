"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowRight, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { GameIcon } from "@/components/games/GameIcon";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { getAdminApi } from "@/lib/admin/api";
import { adminQueries } from "@/lib/admin/queries";
import { MIN_GAME_QUESTIONS } from "@/lib/admin/questions";
import { adminGameTopicPath } from "@/lib/admin/routes";
import { GAME_IDS } from "@/lib/games/config";
import { usePathname, useRouter } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils/cn";

/**
 * Darslik mavzusining o'yin testlari — faqat holat va havola: savollar O'yinlar sahifasida
 * tahrirlanadi. Tugma mavzuni (idempotent) yaratadi va `?qaytish=` bilan shu sahifaga qaytaradi.
 */
export function GameTestsTab({ topicId }: { topicId: string }) {
  const t = useTranslations("admin.topic.games");
  const router = useRouter();
  const pathname = usePathname();
  const questions = useQuery(adminQueries.topicQuestions(topicId));
  const open = useMutation({
    mutationFn: () => getAdminApi().createGameTopic({ chapter_id: topicId }),
    onSuccess: (topic) => router.push(adminGameTopicPath(topic.id, pathname)),
  });

  if (questions.isPending) return <Skeleton className="h-36 w-full rounded-xl" />;

  const list = questions.data ?? [];
  const active = list.filter((question) => question.is_active).length;
  const missing = Math.max(0, MIN_GAME_QUESTIONS - active);
  const playable = missing === 0;

  return (
    <section
      aria-labelledby="topic-game-tests"
      className="border-border bg-surface flex flex-col gap-5 rounded-xl border p-5 sm:flex-row sm:items-center sm:gap-6"
    >
      <div className="flex items-center gap-4">
        <span
          className={cn(
            "flex size-16 shrink-0 flex-col items-center justify-center rounded-2xl text-2xl font-bold tabular-nums",
            playable
              ? "bg-success-soft text-success-soft-foreground"
              : "bg-primary-soft text-primary-soft-foreground",
          )}
        >
          {list.length}
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id="topic-game-tests" className="font-semibold">
            {t("count", { count: list.length })}
          </h2>
          <p className={cn("text-sm", playable ? "text-success" : "text-muted")}>
            {playable ? t("playable") : t("needs", { count: missing })}
          </p>
          <div className="mt-1 flex gap-1.5">
            {GAME_IDS.map((game) => (
              <GameIcon
                key={game}
                game={game}
                className={cn("size-8 rounded-lg [&_svg]:size-4", !playable && "opacity-40")}
              />
            ))}
          </div>
        </div>
      </div>
      <div className="flex flex-col gap-2 sm:ml-auto sm:items-end">
        <Button onClick={() => open.mutate()} disabled={open.isPending}>
          {open.isPending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : (
            <ArrowRight className="size-4" aria-hidden />
          )}
          {t("edit")}
        </Button>
        <p className="text-muted max-w-xs text-xs sm:text-right">{t("hint")}</p>
        {open.isError && (
          <p role="alert" className="text-danger text-sm">
            {t("failed")}
          </p>
        )}
      </div>
    </section>
  );
}
