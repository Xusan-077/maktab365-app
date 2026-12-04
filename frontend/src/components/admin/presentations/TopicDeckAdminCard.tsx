"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PencilLine, Plus, Presentation } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonVariants } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { adminPresentationPath } from "@/lib/admin/routes";
import { ApiError } from "@/lib/api/types";
import { Link, usePathname, useRouter } from "@/lib/i18n/navigation";
import { adminPresentationKeys, getPresentationsAdminApi } from "@/lib/presentations/admin-api";
import { getPresentationsApi } from "@/lib/presentations/api";

/** Muharrir havolasi; «Orqaga» shu mavzu sahifasiga qaytaradi. */
const editorHref = (id: string, returnTo: string) =>
  `${adminPresentationPath(id)}?qaytish=${encodeURIComponent(returnTo)}`;

/**
 * Admin mavzu sahifasining «Taqdimot» tabi: interaktiv prezentatsiya holati va muharrirga havola.
 * Mavzu bo'yicha qidiruv ochiq endpoint orqali (staff qoralamani ham ko'radi).
 */
export function TopicDeckAdminCard({ topicId, title }: { topicId: string; title: string }) {
  const t = useTranslations("deckEditor");
  const pathname = usePathname();
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [failed, setFailed] = useState(false);
  const { data, isPending, refetch } = useQuery({
    queryKey: [...adminPresentationKeys.all(), "topic", topicId],
    queryFn: () => getPresentationsApi().topicPresentation(topicId),
  });

  const create = async () => {
    setCreating(true);
    setFailed(false);
    try {
      const created = await getPresentationsAdminApi().create({
        chapter_id: topicId,
        title,
        source: "template",
      });
      router.push(editorHref(created.id, pathname));
    } catch (error) {
      if (error instanceof ApiError && error.code === "presentation_exists") void refetch();
      else setFailed(true);
      setCreating(false);
    }
  };

  return (
    <section
      className="border-border bg-surface flex flex-col gap-3 rounded-xl border p-4"
      aria-labelledby="topic-deck-title"
      data-testid="topic-deck-admin"
    >
      <div className="flex items-start gap-3">
        <Presentation className="text-primary-600 mt-0.5 size-5 shrink-0" aria-hidden />
        <div className="min-w-0 flex-1">
          <h3 id="topic-deck-title" className="font-semibold">
            {t("topicCard.title")}
          </h3>
          <p className="text-muted text-sm">{t("topicCard.description")}</p>
        </div>
      </div>
      {isPending ? (
        <Skeleton className="h-10" />
      ) : data ? (
        <div className="flex flex-wrap items-center gap-3">
          <Badge variant={data.status === "published" ? "success" : "neutral"}>
            {t(data.status === "published" ? "status.published" : "status.draft")}
          </Badge>
          <span className="text-muted text-sm tabular-nums">
            {t("list.slides", { count: data.slide_count })}
          </span>
          <Link
            href={editorHref(data.id, pathname)}
            className={buttonVariants({ variant: "secondary", className: "ml-auto" })}
          >
            <PencilLine className="size-4" aria-hidden />
            {t("topicCard.edit")}
          </Link>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-muted text-sm">{t("topicCard.none")}</p>
          <Button className="ml-auto" loading={creating} onClick={() => void create()}>
            <Plus className="size-4" aria-hidden />
            {t("topicCard.create")}
          </Button>
        </div>
      )}
      {failed && (
        <p role="alert" className="text-danger text-sm">
          {t("errors.generic")}
        </p>
      )}
    </section>
  );
}
