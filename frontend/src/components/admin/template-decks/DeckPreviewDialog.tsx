"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ExternalLink, Loader2, Maximize2, Pencil } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { getTemplateDecksAdminApi } from "@/lib/template-decks/admin-api";
import { deckKeys, deckQueries, RENDER_POLL_MS } from "@/lib/template-decks/queries";
import type { DeckAdmin } from "@/lib/template-decks/types";
import { formatDate } from "@/lib/utils/format-date";
import type { LocalizedText } from "@/types/i18n";
import { DeckDownloadButtons } from "./DeckDownloadButtons";
import { DeckSlidesViewer } from "./DeckSlidesViewer";
import { DeckThumbGrid } from "./DeckThumbGrid";
import { deckBadge, deckSiteHref, isEditableDeck, isRendering } from "./deck-meta";

/**
 * Taqdimotni ko'rish oynasi (ikkala tur uchun bir xil): sahifalar eskizlari, ma'lumot va amallar —
 * to'liq ekranda ko'rish, PDF/PPTX yuklab olish, saytda ochish, tahrirlash. Eskiz bosilsa shu
 * sahifadan to'liq ko'rgich ochiladi.
 */
export function DeckPreviewDialog({
  deck,
  onClose,
  onEdit,
}: {
  deck: DeckAdmin | null;
  onClose: () => void;
  onEdit?: (deck: DeckAdmin) => void;
}) {
  const t = useTranslations("templateDecks.admin.preview");
  const tl = useTranslations("templateDecks.admin.add.list");
  const tf = useTranslations("templateDecks.admin.filters");
  const locale = useLocale() as Locale;
  const templates = useQuery({
    ...deckQueries.pptxTemplates(),
    enabled: Boolean(deck?.pptx_template),
  });
  const [viewerPage, setViewerPage] = useState<number | null>(null);
  // Ochiq oynada eng so'nggi holat (PPTX fonda tayyorlanayotgan bo'lsa — tayyor bo'lguncha).
  const detail = useQuery({
    queryKey: [...deckKeys.admin, "detail", deck?.id],
    queryFn: () => getTemplateDecksAdminApi().get(deck!.id),
    enabled: deck !== null,
    initialData: deck ?? undefined,
    refetchInterval: (query) =>
      query.state.data && isRendering(query.state.data) ? RENDER_POLL_MS : false,
  });

  // Yopilgan oynaning oxirgi taqdimoti (yopilish animatsiyasida mazmun yo'qolmasin).
  const [shown, setShown] = useState<DeckAdmin | null>(deck);
  if (deck && deck !== shown) setShown(deck);
  const current = (deck && detail.data?.id === deck.id ? detail.data : deck) ?? shown;

  if (!current) return null;

  const title = current.topic || current.title;
  const subject = current.subject_title
    ? getLocalized(current.subject_title as LocalizedText, locale)
    : current.subject;
  const book = current.chapter
    ? getLocalized(current.chapter.book_title as LocalizedText, locale)
    : null;
  const template = templates.data?.find((item) => item.id === current.pptx_template);
  const failed = current.render_status === "failed";
  const reason = tl.has(`renderErrors.${current.render_error}`)
    ? tl(`renderErrors.${current.render_error}` as never)
    : tl("renderErrors.render_failed");
  const published = current.status === "published";

  return (
    <>
      <Dialog
        open={deck !== null}
        onOpenChange={(open) => !open && onClose()}
        title={title}
        description={t("meta", { subject: subject ?? "", grade: current.grade })}
        className="sm:max-w-4xl"
      >
        <div className="flex flex-col gap-5" data-testid="deck-preview">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Badge variant={current.pptx_template ? "primary" : "neutral"}>
              {deckBadge(current)}
            </Badge>
            <Badge variant={published ? "success" : "accent"}>
              {tf(`statuses.${published ? "published" : "draft"}`)}
            </Badge>
            {current.slide_count > 0 && (
              <span className="text-muted">{t("pages", { count: current.slide_count })}</span>
            )}
            {template && (
              <span className="text-muted">· {t("template", { name: template.name })}</span>
            )}
            <span className="text-muted">
              · {t("updated", { date: formatDate(current.updated_at, locale, "dateTime") })}
            </span>
          </div>

          {current.chapter && book && (
            <p className="text-sm">
              <span className="text-muted">{t("chapter")}: </span>
              <span className="font-medium">
                {tf("gradeValue", { grade: current.chapter.grade })} · {book} —{" "}
                {current.chapter.title}
              </span>
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {current.pdf_url && (
              <Button
                className="gap-2"
                onClick={() => setViewerPage(1)}
                data-testid="deck-preview-open"
              >
                <Maximize2 className="size-4" aria-hidden="true" />
                {t("openViewer")}
              </Button>
            )}
            <DeckDownloadButtons deck={current} size="md" />
            {published && (
              <Button
                variant="ghost"
                className="gap-2"
                onClick={() => window.open(deckSiteHref(current), "_blank", "noopener")}
              >
                <ExternalLink className="size-4" aria-hidden="true" />
                {t("openOnSite")}
              </Button>
            )}
            {onEdit && isEditableDeck(current) && (
              <Button variant="ghost" className="gap-2" onClick={() => onEdit(current)}>
                <Pencil className="size-4" aria-hidden="true" />
                {t("edit")}
              </Button>
            )}
          </div>

          <section aria-label={t("slides")} className="flex flex-col gap-3">
            {current.pdf_url ? (
              <DeckThumbGrid
                key={current.pdf_url}
                src={current.pdf_url}
                pageCount={current.slide_count}
                onOpen={setViewerPage}
              />
            ) : isRendering(current) ? (
              <p
                className="bg-subtle text-muted flex items-center gap-2 rounded-lg p-4 text-sm"
                role="status"
              >
                <Loader2 className="size-4 animate-spin" aria-hidden />
                {t("rendering")}
              </p>
            ) : failed ? (
              <p
                className="bg-danger-soft text-danger-soft-foreground flex items-center gap-2 rounded-lg p-4 text-sm"
                role="alert"
              >
                <AlertTriangle className="size-4" aria-hidden />
                {t("failed", { reason })}
              </p>
            ) : (
              <p className="bg-subtle text-muted rounded-lg p-4 text-sm">
                {current.source === "html" || current.source === "template"
                  ? t("noPreview")
                  : t("noFile")}
              </p>
            )}
          </section>
        </div>
      </Dialog>

      {current.pdf_url && (
        <DeckSlidesViewer
          open={viewerPage !== null}
          onClose={() => setViewerPage(null)}
          title={title}
          src={current.pdf_url}
          pageCount={current.slide_count}
          initialPage={viewerPage ?? 1}
          actions={<DeckDownloadButtons deck={current} tone="dark" />}
        />
      )}
    </>
  );
}
