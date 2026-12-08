"use client";

import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Copy, Download, LayoutGrid, MonitorPlay, Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/hooks/useToast";
import { adminQueries } from "@/lib/admin/queries";
import { ADMIN_ROUTES } from "@/lib/admin/routes";
import { Link } from "@/lib/i18n/navigation";
import { PPTX_SAMPLE_URL } from "@/lib/template-decks/admin-api";
import { buildAiPrompt } from "@/lib/template-decks/ai-prompt";
import { deckQueries } from "@/lib/template-decks/queries";
import type { LocalizedText } from "@/types/i18n";
import { QueryError } from "../QueryError";
import { PptxGuide, PptxTemplateCard } from "./PptxTemplates";
import { PptxTemplateDialog } from "./PptxTemplateDialog";
import { SlideTypesPanel } from "./SlideTypesPanel";

/** «Shablonlar»: PPTX shablon kartalari, «PPTX shablon yuklash», PPTX ko'rsatmasi va AI prompt. */
export function TemplatesView({ nav }: { nav?: ReactNode } = {}) {
  const t = useTranslations("templateDecks.admin.templates");
  const tp = useTranslations("templateDecks.admin.templates.pptx");
  const [uploadOpen, setUploadOpen] = useState(false);
  const pptx = useQuery(deckQueries.pptxTemplates());
  const subjects = useQuery(adminQueries.subjects());
  const subjectTitle = (slug: string) =>
    subjects.data?.find((subject) => subject.slug === slug)?.title as LocalizedText | undefined;
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const slideTypes = useQuery(deckQueries.slideTypes());
  const prompt = slideTypes.data ? buildAiPrompt(slideTypes.data) : "";

  const copy = async () => {
    if (!prompt) return;
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ variant: "error", title: t("prompt.copyFailed") });
    }
  };

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("lead")}
        action={
          <Button className="gap-2" onClick={() => setUploadOpen(true)} data-testid="pptx-upload">
            <Upload className="size-4" aria-hidden="true" />
            {tp("upload")}
          </Button>
        }
      />
      {nav}

      <div className="bg-subtle flex flex-wrap items-center justify-between gap-3 rounded-xl p-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="font-bold">{tp("title")}</h2>
          <p className="text-muted text-sm">{tp("lead")}</p>
        </div>
        <a
          href={PPTX_SAMPLE_URL}
          download
          className="border-border bg-surface hover:bg-background inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg border px-3 text-sm font-semibold"
          data-testid="pptx-sample"
        >
          <Download className="size-4" aria-hidden="true" />
          {tp("sample")}
        </a>
        <Link
          href={ADMIN_ROUTES.templatePreview}
          className="border-border bg-surface hover:bg-background inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg border px-3 text-sm font-semibold"
          data-testid="template-preview-link"
        >
          <LayoutGrid className="size-4" aria-hidden="true" />
          {tp("templatePreview")}
        </Link>
        <Link
          href={ADMIN_ROUTES.htmlRenderer}
          className="border-border bg-surface hover:bg-background inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg border px-3 text-sm font-semibold"
          data-testid="html-renderer-link"
        >
          <MonitorPlay className="size-4" aria-hidden="true" />
          {tp("htmlRenderer")}
        </Link>
      </div>

      <section
        aria-label={t("title")}
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3"
        data-testid="template-cards"
      >
        {pptx.data?.map((template) => (
          <PptxTemplateCard
            key={template.id}
            template={template}
            subjectTitle={subjectTitle(template.subject)}
          />
        ))}
        {pptx.isPending && <Skeleton className="h-64 rounded-xl" />}
      </section>
      {pptx.isError && <QueryError error={pptx.error} onRetry={() => void pptx.refetch()} />}
      {pptx.data?.length === 0 && <p className="text-muted text-sm">{tp("empty")}</p>}

      <PptxGuide />

      <section aria-labelledby="prompt-title" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="prompt-title" className="text-lg font-bold">
              {t("prompt.title")}
            </h2>
            <p className="text-muted text-sm">{t("prompt.lead")}</p>
          </div>
          <Button
            type="button"
            variant="secondary"
            className="gap-2"
            disabled={!prompt}
            onClick={() => void copy()}
          >
            {copied ? (
              <Check className="size-4" aria-hidden="true" />
            ) : (
              <Copy className="size-4" aria-hidden="true" />
            )}
            {copied ? t("prompt.copied") : t("prompt.copy")}
          </Button>
        </div>
        {slideTypes.isPending && <Skeleton className="h-40 rounded-lg" />}
        {slideTypes.isError && (
          <QueryError error={slideTypes.error} onRetry={() => void slideTypes.refetch()} />
        )}
        {prompt && (
          <pre
            tabIndex={0}
            aria-label={t("prompt.label")}
            data-testid="ai-prompt"
            className="bg-subtle text-foreground max-h-96 overflow-auto rounded-lg p-3 text-xs leading-relaxed whitespace-pre-wrap"
          >
            {prompt}
          </pre>
        )}
      </section>

      <SlideTypesPanel />

      <PptxTemplateDialog open={uploadOpen} onOpenChange={setUploadOpen} />
    </>
  );
}
