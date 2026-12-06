"use client";

import { useCallback, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Download, Presentation } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { PdfDeckViewer } from "@/components/presentations/PdfDeckViewer";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { ApiError } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { Link } from "@/lib/i18n/navigation";
import { validateDeck } from "@/lib/template-decks/schema";
import { deckQueries } from "@/lib/template-decks/queries";
import { ROUTES } from "@/lib/utils/routes";
import { getTemplate, templateForSubject } from "@/presentation-templates/registry";
import type { LocalizedText } from "@/types/i18n";
import { DeckPlayer } from "./DeckPlayer";

const back =
  "text-link inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold hover:underline";

/** Ochiq taqdimot sahifasi `/taqdimot/<id>`: JSON — `DeckPlayer`, PDF va PPTX shablonli — pdf.js ko'rgichi. */
export function DeckPageView({ id }: { id: string }) {
  const t = useTranslations("templateDecks");
  const locale = useLocale() as Locale;
  const searchParams = useSearchParams();
  const query = useQuery(deckQueries.detail(id));
  const deck = query.data;

  // `?slayd=N` (1 dan) — sahifa raqami; o'zgarganda URL jimgina yangilanadi.
  const initial = Math.max(0, (Number(searchParams.get("slayd")) || 1) - 1);
  const onIndexChange = useCallback((index: number) => {
    const url = new URL(window.location.href);
    if (index > 0) url.searchParams.set("slayd", String(index + 1));
    else url.searchParams.delete("slayd");
    window.history.replaceState(window.history.state, "", url);
  }, []);

  const parsed = useMemo(
    () => (deck?.source === "json" ? validateDeck({ slides: deck.slides }) : null),
    [deck],
  );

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
              <Link href={ROUTES.decks} className={back}>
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

  const subject = deck.subject_title
    ? getLocalized(deck.subject_title as LocalizedText, locale)
    : deck.subject;

  // PDF manba va PPTX shablonli taqdimot (serverda tayyorlangan PDF) — pdf.js ko'rgichi.
  if (deck.source === "pdf" || deck.pptx_template) {
    return deck.pdf_url ? (
      <div className="h-dvh bg-neutral-950">
        <PdfDeckViewer
          src={deck.pdf_url}
          pageCount={deck.slide_count}
          title={deck.topic}
          backHref={ROUTES.decks}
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

  const template = getTemplate(deck.template_id) ?? templateForSubject(deck.subject);
  if (!template || !parsed || Object.keys(parsed.errors).length > 0) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-16">
        <EmptyState icon={Presentation}>{t("page.broken")}</EmptyState>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-4 sm:py-6">
      <header className="flex flex-col gap-1">
        <Link href={ROUTES.decks} className={back}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          {t("page.toCatalog")}
        </Link>
        <p className="text-muted text-sm font-semibold">
          {subject} · {t("card.grade", { grade: deck.grade })}
        </p>
        <h1 className="text-2xl leading-tight font-extrabold text-balance sm:text-3xl">
          {deck.topic}
        </h1>
      </header>
      <DeckPlayer
        slides={parsed.slides}
        template={template}
        topic={deck.topic}
        initialIndex={initial}
        onIndexChange={onIndexChange}
      />
    </div>
  );
}
