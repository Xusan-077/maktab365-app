"use client";

import { useMutation } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/hooks/useToast";
import { saveViaTelegram } from "@/lib/telegram/save-file";
import { getTemplateDecksAdminApi } from "@/lib/template-decks/admin-api";
import type { DeckAdmin, DeckFileKind } from "@/lib/template-decks/types";

/** Fayl nomi bilan yuklab olish (R2'da `attachment` bilan imzolangan havola). */
function save(url: string, filename: string) {
  if (saveViaTelegram(url, filename)) return;
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.append(link);
  link.click();
  link.remove();
}

/** Taqdimotda qaysi fayllar bor: PDF (PDF manba yoki PPTX'dan tayyorlangan) va `.pptx`. */
export const deckFiles = (deck: DeckAdmin): DeckFileKind[] => [
  ...(deck.pdf_url ? (["pdf"] as const) : []),
  ...(deck.pptx_url ? (["pptx"] as const) : []),
];

/** Faylni yuklab olish: tugmalar va qator menyusi uchun bitta mutatsiya. */
export function useDeckDownload(deck: DeckAdmin) {
  const t = useTranslations("templateDecks.admin.row");
  const { toast } = useToast();
  return useMutation({
    mutationFn: (kind: DeckFileKind) => getTemplateDecksAdminApi().download(deck.id, kind),
    onSuccess: ({ url, filename }) => save(url, filename),
    onError: () => toast({ variant: "error", title: t("downloadFailed") }),
  });
}

/**
 * «PDF» va «PPTX» yuklab olish tugmalari — ikkala turdagi taqdimot uchun bir xil (PPTX faqat
 * shablonli taqdimotda). `tone="dark"` — to'liq ekran ko'rgich sarlavhasida.
 */
export function DeckDownloadButtons({
  deck,
  tone = "default",
  size = "sm",
}: {
  deck: DeckAdmin;
  tone?: "default" | "dark";
  size?: "sm" | "md";
}) {
  const t = useTranslations("templateDecks.admin.row");
  const download = useDeckDownload(deck);
  const files = deckFiles(deck);
  if (files.length === 0) return null;
  return (
    <>
      {files.map((kind) => {
        const label = kind === "pdf" ? t("downloadPdfLabel") : t("downloadPptxLabel");
        const pending = download.isPending && download.variables === kind;
        return tone === "dark" ? (
          <button
            key={kind}
            type="button"
            onClick={() => download.mutate(kind)}
            disabled={pending}
            aria-label={label}
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-white/10 px-4 text-sm font-medium text-white hover:bg-white/20 focus-visible:outline-white disabled:opacity-60"
            data-testid={`deck-download-${kind}`}
          >
            <Download className="size-4" aria-hidden />
            {kind === "pdf" ? t("downloadPdf") : t("downloadPptx")}
          </button>
        ) : (
          <Button
            key={kind}
            variant={size === "md" ? "secondary" : "ghost"}
            size={size}
            className="gap-1.5"
            loading={pending}
            onClick={() => download.mutate(kind)}
            aria-label={label}
            data-testid={`deck-download-${kind}`}
          >
            <Download className="size-4" aria-hidden="true" />
            {kind === "pdf" ? t("downloadPdf") : t("downloadPptx")}
          </Button>
        );
      })}
    </>
  );
}
