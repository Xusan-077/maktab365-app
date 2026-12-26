"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, Gamepad2, Play, Sparkles, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useAdminIdentity } from "@/components/admin/AdminRoleProvider";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { QueryError } from "@/components/admin/QueryError";
import { QuestionsEditor } from "@/components/admin/topic/QuestionsEditor";
import { Button, buttonVariants } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/hooks/useToast";
import { getAdminApi } from "@/lib/admin/api";
import { PLAYABLE_MIN, topicReadiness } from "@/lib/admin/game-topics";
import { canDelete } from "@/lib/admin/permissions";
import { adminKeys, adminQueries } from "@/lib/admin/queries";
import { safeAdminReturn } from "@/lib/admin/return-to";
import { ADMIN_ROUTES, adminTopicPath } from "@/lib/admin/routes";
import type { AdminGameTopic } from "@/lib/admin/types";
import { gamesHref } from "@/lib/games/filters";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { Link, useRouter } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { ASIDE_CARD } from "../edit/aside-card";
import { EditLayout } from "../edit/EditLayout";
import { FreeTopicSettings } from "./FreeTopicSettings";
import { ReadinessMeter } from "./ReadinessMeter";

function TryGame({ topic }: { topic: AdminGameTopic }) {
  const t = useTranslations("admin.games.topic");
  if (!topic.playable) {
    return (
      <Button variant="secondary" disabled title={t("tryHint", { count: PLAYABLE_MIN })}>
        <Play className="size-4" aria-hidden />
        {t("tryGame")}
      </Button>
    );
  }
  return (
    <Link
      href={gamesHref({ q: topic.title, grade: topic.grade })}
      target="_blank"
      rel="noopener"
      className={buttonVariants({ variant: "secondary" })}
    >
      <Play className="size-4" aria-hidden />
      {t("tryGame")}
    </Link>
  );
}

function TopicMeta({ topic }: { topic: AdminGameTopic }) {
  const t = useTranslations("admin.games");
  const locale = useLocale() as Locale;
  const chips = [
    t("row.grade", { grade: topic.grade }),
    topic.textbook ? getLocalized(topic.textbook.title, locale) : t("row.free"),
    topic.subject && !topic.textbook ? getLocalized(topic.subject.title, locale) : null,
  ].filter((chip): chip is string => Boolean(chip));
  return (
    <ul className="-mt-2 flex flex-wrap items-center gap-2">
      {chips.map((chip, index) => (
        <li
          key={chip}
          className={cn(
            "flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium",
            index === 0
              ? "bg-primary-soft text-primary-soft-foreground tabular-nums"
              : "bg-subtle text-foreground",
          )}
        >
          {index === 1 &&
            (topic.textbook ? (
              <BookOpen className="size-3.5" aria-hidden />
            ) : (
              <Sparkles className="size-3.5" aria-hidden />
            ))}
          {chip}
        </li>
      ))}
    </ul>
  );
}

function SourceCard({ topic }: { topic: AdminGameTopic }) {
  const t = useTranslations("admin.games.topic.source");
  const locale = useLocale() as Locale;
  if (!topic.textbook || !topic.chapter_id) return null;
  return (
    <section aria-labelledby="game-topic-source" className={ASIDE_CARD}>
      <h2 id="game-topic-source" className="font-semibold">
        {t("title")}
      </h2>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
        <dt className="text-muted">{t("title")}</dt>
        <dd className="font-medium">{getLocalized(topic.textbook.title, locale)}</dd>
        <dt className="text-muted">{t("chapter")}</dt>
        <dd className="font-medium tabular-nums">
          {topic.chapter_position}
          {topic.page ? `, ${t("page", { page: topic.page })}` : ""}
        </dd>
      </dl>
      <p className="text-muted text-sm">{t("readonly")}</p>
      <Link
        href={adminTopicPath(topic.textbook.id, topic.chapter_id)}
        className={buttonVariants({ variant: "secondary", size: "sm" })}
      >
        <BookOpen className="size-4" aria-hidden />
        {t("openTopic")}
      </Link>
    </section>
  );
}

function DangerZone({ topic, onDeleted }: { topic: AdminGameTopic; onDeleted: () => void }) {
  const t = useTranslations("admin.games.topic.danger");
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [confirming, setConfirming] = useState(false);
  const remove = useMutation({
    mutationFn: () => getAdminApi().deleteGameTopic(topic.id),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: adminKeys.gameTopic(topic.id) });
      void queryClient.invalidateQueries({ queryKey: adminKeys.gameTopicsAll() });
      toast({ variant: "success", title: t("deleted") });
      onDeleted();
    },
  });
  return (
    <section aria-labelledby="game-topic-danger" className={cn(ASIDE_CARD, "border-danger/40")}>
      <h2 id="game-topic-danger" className="text-danger font-semibold">
        {t("title")}
      </h2>
      <Button variant="danger" size="sm" onClick={() => setConfirming(true)}>
        <Trash2 className="size-4" aria-hidden />
        {t("delete")}
      </Button>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={t("confirmTitle")}
        description={t("confirmText", { title: topic.title, count: topic.question_count })}
        confirmLabel={t("delete")}
        onConfirm={() => remove.mutate()}
        pending={remove.isPending}
        error={remove.isError ? t("failed") : undefined}
      />
    </section>
  );
}

/**
 * Admin: bitta o'yin mavzusi (`/admin/games/<id>`). Savollar — mavjud `QuestionsEditor`;
 * o'ngda tayyorlik, sozlamalar (erkin) yoki darslik ma'lumoti, xavfli zona.
 * «Orqaga» — `?qaytish=` (faqat admin ichidagi yo'l), bo'lmasa O'yinlar ro'yxati.
 */
export function GameTopicView({ id }: { id: string }) {
  const t = useTranslations("admin.games.topic");
  const router = useRouter();
  const queryClient = useQueryClient();
  const { role } = useAdminIdentity();
  const searchParams = useSearchParams();
  const backHref = safeAdminReturn(searchParams.get("qaytish"), ADMIN_ROUTES.games);
  const { data: topic, error, refetch } = useQuery(adminQueries.gameTopic(id));
  // Savollar qo'shilsa/o'chirilsa — tayyorlik va sonlar yangilansin.
  const questions = useQuery({ ...adminQueries.topicQuestions(id), enabled: false });
  useEffect(() => {
    if (questions.dataUpdatedAt) {
      void queryClient.invalidateQueries({ queryKey: adminKeys.gameTopic(id) });
      void queryClient.invalidateQueries({ queryKey: adminKeys.gameTopicsAll() });
    }
  }, [questions.dataUpdatedAt, id, queryClient]);

  if (error) {
    if ((error as { status?: number }).status === 404) {
      return (
        <EmptyState
          icon={Gamepad2}
          action={
            <Link href={ADMIN_ROUTES.games} className={buttonVariants({ variant: "secondary" })}>
              {t("toList")}
            </Link>
          }
        >
          {t("notFound")}
        </EmptyState>
      );
    }
    return <QueryError error={error} onRetry={() => void refetch()} />;
  }
  if (!topic) return <Skeleton className="h-96" />;

  const readiness = topicReadiness(topic);

  return (
    <EditLayout
      backHref={backHref}
      backLabel={t(backHref === ADMIN_ROUTES.games ? "toList" : "back")}
      title={topic.title}
      badge={<TryGame topic={topic} />}
      main={
        <>
          <TopicMeta topic={topic} />
          <section aria-labelledby="game-topic-questions" className="flex flex-col gap-4">
            <h2 id="game-topic-questions" className="text-xl font-semibold">
              {t("questions")}
            </h2>
            <QuestionsEditor topicId={topic.id} />
          </section>
        </>
      }
      asideLabel={t("settings.title")}
      aside={
        <>
          <section aria-labelledby="game-topic-readiness" className={ASIDE_CARD}>
            <h2 id="game-topic-readiness" className="font-semibold">
              {t("readiness")}
            </h2>
            <ReadinessMeter {...readiness} />
          </section>
          {topic.kind === "free" ? (
            <FreeTopicSettings key={topic.updated_at} topic={topic} />
          ) : (
            <SourceCard topic={topic} />
          )}
          {canDelete(role) && (
            <DangerZone topic={topic} onDeleted={() => router.replace(backHref)} />
          )}
        </>
      }
    />
  );
}
