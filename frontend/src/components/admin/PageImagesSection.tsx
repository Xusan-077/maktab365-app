"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Images } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/hooks/useToast";
import { getAdminApi } from "@/lib/admin/api";
import { ADMIN_ROOT_KEY, adminKeys, adminQueries } from "@/lib/admin/queries";
import type { AdminPdfBook } from "@/lib/admin/types";
import { ConfirmDialog } from "./ConfirmDialog";
import { ASIDE_CARD } from "./edit/aside-card";
import { useAdminErrorText } from "./useAdminErrorText";

/** Navbatda/aylantirilayotganda holat shu oraliqda qayta so'raladi. */
export const PAGES_POLL_MS = 5000;

type PagesStatus = AdminPdfBook["pages_status"];

const STATUS_VARIANT: Record<PagesStatus, BadgeVariant> = {
  none: "neutral",
  queued: "neutral",
  processing: "primary",
  done: "success",
  failed: "danger",
};

const PAGE_ERRORS = ["render_failed", "no_public_storage"] as const;

export const isRendering = (status: PagesStatus) => status === "queued" || status === "processing";

/** Bet rasmlari holati: yopiq (yuklab olinmaydigan) kitobda — nega yo'qligi. */
export function PagesBadge({ book }: { book: AdminPdfBook }) {
  const t = useTranslations("admin.pageImages");
  if (!book.has_file) return null;
  if (!book.pages_eligible) {
    return <Badge variant="neutral">{t("status.closed")}</Badge>;
  }
  return (
    <Badge
      variant={STATUS_VARIANT[book.pages_status]}
      className="self-start whitespace-nowrap"
      data-testid="pages-status"
    >
      {t(`status.${book.pages_status}`, { done: book.pages_done, total: book.page_count })}
    </Badge>
  );
}

export function useRenderPages() {
  const t = useTranslations("admin.pageImages");
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const errorText = useAdminErrorText();
  return useMutation({
    mutationFn: (bookId: string) => getAdminApi().renderPdfPages(bookId),
    onSuccess: async (updated) => {
      queryClient.setQueryData(adminKeys.pdfBook(updated.id), updated);
      await queryClient.invalidateQueries({ queryKey: ADMIN_ROOT_KEY });
      toast({ variant: "success", title: t("queued") });
    },
    onError: (error) => toast({ variant: "error", title: errorText(error) }),
  });
}

/** «Hammasini aylantirish»: tayyor bo'lmagan barcha ochiq kitoblar (faqat admin). */
export function RenderAllPagesButton() {
  const t = useTranslations("admin.pageImages");
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const errorText = useAdminErrorText();
  const [open, setOpen] = useState(false);
  const renderAll = useMutation({
    mutationFn: () => getAdminApi().renderAllPdfPages(),
    onSuccess: async ({ queued }) => {
      await queryClient.invalidateQueries({ queryKey: ADMIN_ROOT_KEY });
      setOpen(false);
      toast({ variant: "success", title: t("allQueued", { count: queued }) });
    },
  });
  return (
    <>
      <Button
        variant="secondary"
        data-testid="render-all-pages"
        onClick={() => {
          renderAll.reset();
          setOpen(true);
        }}
      >
        <Images className="size-4" aria-hidden />
        {t("renderAll")}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={t("renderAllTitle")}
        description={t("renderAllDescription")}
        confirmLabel={t("renderAll")}
        pending={renderAll.isPending}
        error={renderAll.isError ? errorText(renderAll.error) : undefined}
        onConfirm={() => renderAll.mutate()}
      />
    </>
  );
}

/** Kitob tahririda: holat va «Qayta aylantirish». */
export function PageImagesSection({ book: initial }: { book: AdminPdfBook }) {
  const t = useTranslations("admin.pageImages");
  const render = useRenderPages();
  const { data: book = initial } = useQuery({
    ...adminQueries.pdfBook(initial.id),
    initialData: initial,
    refetchInterval: (query) =>
      query.state.data && isRendering(query.state.data.pages_status) ? PAGES_POLL_MS : false,
  });

  if (!book.has_file) return null;
  const error = (PAGE_ERRORS as readonly string[]).includes(book.pages_error)
    ? t(`errors.${book.pages_error as (typeof PAGE_ERRORS)[number]}`)
    : t("errors.generic");

  return (
    <section className={ASIDE_CARD} aria-labelledby="pdf-pages" data-testid="pages-section">
      <h2 id="pdf-pages" className="font-semibold">
        {t("title")}
      </h2>
      <p className="text-muted text-sm">
        {t(book.pages_eligible ? "description" : book.status === "draft" ? "draft" : "closed")}
      </p>
      <div className="flex flex-wrap items-center gap-2" aria-live="polite">
        <PagesBadge book={book} />
        {book.pages_status === "failed" && <span className="text-danger text-sm">{error}</span>}
      </div>
      {book.pages_eligible && (
        <div>
          <Button
            size="sm"
            variant="secondary"
            data-testid="render-pages"
            loading={render.isPending}
            onClick={() => render.mutate(book.id)}
          >
            {t(book.pages_status === "none" ? "render" : "rerender")}
          </Button>
        </div>
      )}
    </section>
  );
}
