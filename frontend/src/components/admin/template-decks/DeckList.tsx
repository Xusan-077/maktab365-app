"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Download,
  Eye,
  EyeOff,
  FileText,
  Pencil,
  Presentation,
  RotateCw,
  Trash2,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/hooks/useToast";
import { canDelete, canUnpublish } from "@/lib/admin/permissions";
import { ADMIN_DECKS_PAGE_SIZE, getTemplateDecksAdminApi } from "@/lib/template-decks/admin-api";
import { deckKeys, deckQueries } from "@/lib/template-decks/queries";
import { presentationKeys } from "@/lib/presentations/queries";
import type { DeckAdmin } from "@/lib/template-decks/types";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { formatDate } from "@/lib/utils/format-date";
import { deckPath, presentationPath } from "@/lib/utils/routes";
import type { LocalizedText } from "@/types/i18n";
import { ConfirmDialog } from "../ConfirmDialog";
import { Pagination } from "../Pagination";
import { QueryError } from "../QueryError";
import { useAdminIdentity } from "../AdminRoleProvider";
import { useAdminErrorText } from "../useAdminErrorText";

/** Saqlangan taqdimotlar: saytda ochish, tahrirlash (JSON almashtirish), o'chirish, yashirish. */
/** Manba qisqartmasi (texnik belgi, tarjima qilinmaydi). */
const SOURCE_BADGE: Record<DeckAdmin["source"], string> = {
  json: "JSON",
  pdf: "PDF",
  template: "JSON",
  html: "HTML",
};

export function DeckList({
  editingId,
  onEdit,
}: {
  editingId: string | null;
  onEdit: (deck: DeckAdmin) => void;
}) {
  const t = useTranslations("templateDecks.admin.add.list");
  const tc = useTranslations("templateDecks");
  const locale = useLocale() as Locale;
  const { role } = useAdminIdentity();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const errorText = useAdminErrorText();
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [toDelete, setToDelete] = useState<DeckAdmin | null>(null);

  const list = useQuery(deckQueries.adminList({ q: q.trim() || undefined, page }));
  const refresh = () => queryClient.invalidateQueries({ queryKey: deckKeys.admin });
  const publicRefresh = () => queryClient.invalidateQueries({ queryKey: presentationKeys.root });

  const remove = useMutation({
    mutationFn: (deck: DeckAdmin) => getTemplateDecksAdminApi().remove(deck.id),
    onSuccess: async () => {
      setToDelete(null);
      toast({ variant: "success", title: t("deleted") });
      await Promise.all([refresh(), publicRefresh()]);
    },
  });
  const rerender = useMutation({
    mutationFn: (deck: DeckAdmin) => getTemplateDecksAdminApi().render(deck.id),
    onSuccess: () => refresh(),
    onError: (error) => toast({ variant: "error", title: errorText(error) }),
  });
  const visibility = useMutation({
    mutationFn: (deck: DeckAdmin) =>
      deck.status === "published"
        ? getTemplateDecksAdminApi().unpublish(deck.id)
        : getTemplateDecksAdminApi().publish(deck.id),
    onSuccess: async (deck) => {
      toast({
        variant: "success",
        title: t(deck.status === "published" ? "published" : "unpublished"),
      });
      await Promise.all([refresh(), publicRefresh()]);
    },
    onError: (error) => toast({ variant: "error", title: errorText(error) }),
  });

  const rows = list.data?.results ?? [];
  const total = list.data?.count ?? 0;

  return (
    <section aria-labelledby="deck-list-title" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="deck-list-title" className="text-lg font-bold">
          {t("title")}
        </h2>
        <div className="w-full sm:w-72">
          <Input
            type="search"
            value={q}
            onChange={(event) => {
              setQ(event.target.value);
              setPage(1);
            }}
            aria-label={t("search")}
            placeholder={t("search")}
          />
        </div>
      </div>

      {list.isError ? (
        <QueryError error={list.error} onRetry={() => void list.refetch()} />
      ) : list.isPending ? (
        <Skeleton className="h-40" />
      ) : rows.length === 0 ? (
        <EmptyState icon={Presentation}>{t("empty")}</EmptyState>
      ) : (
        <ul className="flex flex-col gap-2" data-testid="deck-list">
          {rows.map((deck) => {
            const subject = deck.subject_title
              ? getLocalized(deck.subject_title as LocalizedText, locale)
              : deck.subject;
            const pptx = Boolean(deck.pptx_template);
            const rendering =
              deck.render_status === "queued" || deck.render_status === "processing";
            const failed = deck.render_status === "failed";
            const noFile =
              (deck.source === "pdf" && deck.slide_count === 0) || (pptx && !deck.pdf_url);
            // Formada faqat PPTX shablonli (`json`) va PDF taqdimotlar tahrirlanadi; eski kod
            // shablonli (`template`) va HTML taqdimotlar ro'yxatda — ko'rish, nashr, o'chirish.
            const editable = deck.source === "json" || deck.source === "pdf";
            const href =
              deck.book && deck.chapter_id
                ? presentationPath(deck.book, deck.chapter_id)
                : deckPath(deck.id);
            return (
              <li
                key={deck.id}
                className="border-border bg-surface flex flex-col gap-3 rounded-xl border p-3 sm:flex-row sm:items-center"
                aria-current={editingId === deck.id ? "true" : undefined}
              >
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p className="font-semibold text-balance">{deck.topic || deck.title}</p>
                  <p className="text-muted flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                    <span>
                      {subject} · {tc("card.grade", { grade: deck.grade })}
                    </span>
                    <Badge variant={deck.source === "json" ? "primary" : "neutral"}>
                      {pptx ? "PPTX" : SOURCE_BADGE[deck.source]}
                    </Badge>
                    {rendering ? (
                      <Badge variant="accent" data-testid="deck-rendering">
                        {t("rendering")}
                      </Badge>
                    ) : failed ? (
                      <Badge variant="danger" data-testid="deck-render-failed">
                        {t("renderFailed", {
                          reason: t.has(`renderErrors.${deck.render_error}`)
                            ? t(`renderErrors.${deck.render_error}` as never)
                            : t("renderErrors.render_failed"),
                        })}
                      </Badge>
                    ) : noFile ? (
                      <Badge variant="danger">{t("noFile")}</Badge>
                    ) : (
                      <span>
                        {t(deck.source === "pdf" ? "pages" : "slides", { count: deck.slide_count })}
                      </span>
                    )}
                    {deck.status !== "published" && <Badge variant="accent">{t("hidden")}</Badge>}
                    <span>
                      {t("updatedAt")}: {formatDate(deck.updated_at, locale, "dateTime")}
                    </span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="gap-1.5"
                    onClick={() => window.open(href, "_blank", "noopener")}
                    disabled={deck.status !== "published" || noFile}
                  >
                    <FileText className="size-4" aria-hidden="true" />
                    {t("open")}
                  </Button>
                  {deck.pptx_url && (
                    <a
                      href={deck.pptx_url}
                      download
                      className="text-link hover:bg-subtle inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold"
                    >
                      <Download className="size-4" aria-hidden="true" />
                      {t("downloadPptx")}
                    </a>
                  )}
                  {failed && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-1.5"
                      loading={rerender.isPending && rerender.variables?.id === deck.id}
                      onClick={() => rerender.mutate(deck)}
                    >
                      <RotateCw className="size-4" aria-hidden="true" />
                      {t("retryRender")}
                    </Button>
                  )}
                  {editable && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-1.5"
                      onClick={() => onEdit(deck)}
                    >
                      <Pencil className="size-4" aria-hidden="true" />
                      {t("edit")}
                    </Button>
                  )}
                  {(deck.status !== "published" || canUnpublish(role)) && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-1.5"
                      loading={visibility.isPending && visibility.variables?.id === deck.id}
                      onClick={() => visibility.mutate(deck)}
                    >
                      {deck.status === "published" ? (
                        <EyeOff className="size-4" aria-hidden="true" />
                      ) : (
                        <Eye className="size-4" aria-hidden="true" />
                      )}
                      {deck.status === "published" ? t("unpublish") : t("publish")}
                    </Button>
                  )}
                  {canDelete(role) && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-danger gap-1.5"
                      onClick={() => setToDelete(deck)}
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                      {t("delete")}
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Pagination
        page={page}
        pageSize={ADMIN_DECKS_PAGE_SIZE}
        total={total}
        onPageChange={setPage}
      />

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={t("deleteTitle")}
        description={toDelete ? t("deleteText", { topic: toDelete.topic }) : ""}
        confirmLabel={t("delete")}
        pending={remove.isPending}
        error={remove.isError ? errorText(remove.error) : undefined}
        onConfirm={() => toDelete && remove.mutate(toDelete)}
      />
    </section>
  );
}
