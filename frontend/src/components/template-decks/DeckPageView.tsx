"use client";

import { useQuery } from "@tanstack/react-query";
import { Download, Presentation } from "lucide-react";
import { useTranslations } from "next-intl";
import { PdfDeckViewer } from "@/components/presentations/PdfDeckViewer";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { usePresentationStats } from "@/hooks/usePresentationStats";
import { useTrackEvent } from "@/hooks/useTrackEvent";
import { ApiError } from "@/lib/api/types";
import { Link } from "@/lib/i18n/navigation";
import { presentationCatalogQueries } from "@/lib/presentations/catalog-api";
import { ROUTES } from "@/lib/utils/routes";

const back =
  "text-link inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold hover:underline";

/** Ochiq taqdimot sahifasi `/presentation/<id>`: PDF va PPTX shablonli (tayyor PDF) — pdf.js ko'rgichi. */
export function DeckPageView({
  id,
  backHref = ROUTES.presentations,
  overlay = false,
}: {
  id: string;
  backHref?: string;
  /** Panel ichida: butun ekran qoplamasi (ustoz paneli). */
  overlay?: boolean;
}) {
  const t = useTranslations("templateDecks");
  const query = useQuery(presentationCatalogQueries.detail(id));
  const deck = query.data;
  usePresentationStats(deck?.id);
  useTrackEvent("presentation_open", deck?.id, {
    grade: deck?.grade,
    subject: deck?.subject,
    topicId: deck?.chapter_id,
  });

  if (query.isPending) {
    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-6">
        <Skeleton className="aspect-video w-full" />
      </div>
    );
  }
  if (query.isError || !deck) {
    const missing = query.error instanceof ApiError && query.error.status === 404;
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-16">
        <EmptyState
          icon={Presentation}
          action={
            missing ? (
              <Link href={backHref} className={back}>
                {t("page.toCatalog")}
              </Link>
            ) : (
              <Button variant="secondary" onClick={() => void query.refetch()}>
                {t("catalog.retry")}
              </Button>
            )
          }
        >
          {missing ? t("page.notFound") : t("catalog.error")}
        </EmptyState>
      </div>
    );
  }

  // PDF manba va PPTX shablonli taqdimot (serverda tayyorlangan PDF) — pdf.js ko'rgichi.
  if (deck.source === "pdf" || deck.pptx_template) {
    return deck.pdf_url ? (
      <div className={overlay ? "fixed inset-0 z-50 bg-neutral-950" : "h-dvh bg-neutral-950"}>
        <PdfDeckViewer
          src={deck.pdf_url}
          pageCount={deck.slide_count}
          title={deck.title || deck.topic}
          backHref={backHref}
          actions={
            deck.pptx_url ? (
              <a
                href={deck.pptx_url}
                download
                className="inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-white hover:bg-white/10"
                data-testid="deck-pptx-download"
              >
                <Download className="size-4" aria-hidden="true" />
                <span className="max-sm:sr-only">{t("page.downloadPptx")}</span>
              </a>
            ) : undefined
          }
        />
      </div>
    ) : (
      <div className="mx-auto w-full max-w-3xl px-4 py-16">
        <EmptyState icon={Presentation}>{t("page.notFound")}</EmptyState>
      </div>
    );
  }

  // Shablonsiz JSON (olib tashlangan kod shablonlari) — ko'rsatib bo'lmaydi.
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-16">
      <EmptyState icon={Presentation}>{t("page.broken")}</EmptyState>
    </div>
  );
}
