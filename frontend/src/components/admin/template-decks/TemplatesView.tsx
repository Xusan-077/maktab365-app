"use client";

import { useState } from "react";
import { Check, Copy, Download } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { PageHeader } from "@/components/layout/PageHeader";
import { DeckThumbnail } from "@/components/template-decks/DeckThumbnail";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/hooks/useToast";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { buildAiPrompt } from "@/lib/template-decks/ai-prompt";
import { validateDeck, type DeckSlide } from "@/lib/template-decks/schema";
import { TEMPLATES } from "@/presentation-templates/registry";
import type { DeckTemplate } from "@/presentation-templates/types";

const PATHS = {
  path: "src/presentation-templates/",
  registry: "src/presentation-templates/registry.ts",
  backend: "backend/apps/presentations/deck_templates.py",
};

const THEME_SAMPLE = `// src/presentation-templates/tarix/theme.tsx
export const tarixTheme: DeckTheme = {
  colors: { primary: "#9a3412", secondary: "#f59e0b", surface: "#fffbeb",
            ink: "#1c1917", muted: "#78716c", tint: "#fef3c7",
            correct: "#15803d", wrong: "#b91c1c" },
  fonts: { heading: "var(--font-heading)", body: "var(--font-body)" },
  Background, // dekorativ SVG
  icons: { hero: Scroll, accent: Castle, marker: Dot },
};`;

const REGISTRY_SAMPLE = `// src/presentation-templates/registry.ts
export const TEMPLATES = [geografiyaTemplate, tarixTemplate];

# backend/apps/presentations/deck_templates.py
TEMPLATE_IDS = ("geografiya", "tarix")`;

/** Namuna slaydlar: sarlavha + birinchi mazmunli (jadval/fakt bo'lsa shu) slayd. */
function sampleSlides(template: DeckTemplate): { slides: DeckSlide[]; topic: string } {
  const raw = template.sample as { topic?: string };
  const { slides } = validateDeck(template.sample);
  const second =
    slides.find((slide) => slide.type === "facts" || slide.type === "table") ?? slides[1];
  return { slides: [slides[0], second].filter(Boolean), topic: raw.topic ?? "" };
}

function download(template: DeckTemplate) {
  const blob = new Blob([JSON.stringify(template.sample, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${template.id}-namuna.json`;
  link.click();
  URL.revokeObjectURL(url);
}

function CodeBlock({ children, label }: { children: string; label?: string }) {
  return (
    <pre
      aria-label={label}
      tabIndex={0}
      className="bg-subtle text-foreground overflow-x-auto rounded-lg p-3 text-xs leading-relaxed"
    >
      <code>{children}</code>
    </pre>
  );
}

/** «Shablonlar»: kartalar, «yangi shablon qanday qo'shiladi» qo'llanmasi va AI prompt. */
export function TemplatesView() {
  const t = useTranslations("templateDecks.admin.templates");
  const locale = useLocale() as Locale;
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const prompt = buildAiPrompt();

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ variant: "error", title: t("prompt.copyFailed") });
    }
  };

  const steps = [
    { key: "step1", code: null },
    { key: "step2", code: THEME_SAMPLE },
    { key: "step3", code: REGISTRY_SAMPLE },
    { key: "step4", code: null },
  ] as const;

  return (
    <>
      <PageHeader title={t("title")} description={t("lead")} />

      <section
        aria-label={t("title")}
        className="grid grid-cols-1 gap-4 md:grid-cols-2"
        data-testid="template-cards"
      >
        {TEMPLATES.map((template) => {
          const { slides, topic } = sampleSlides(template);
          const colors = Object.entries(template.theme.colors);
          return (
            <article
              key={template.id}
              className="border-border bg-surface flex min-w-0 flex-col gap-4 rounded-2xl border p-4"
            >
              <header className="flex flex-col gap-1">
                <h2 className="text-lg font-bold">{getLocalized(template.name, locale)}</h2>
                <p className="text-muted text-sm">
                  {t("id", { id: template.id })} · {t("forSubject", { subject: template.subject })}
                </p>
              </header>
              <div>
                <h3 className="text-sm font-semibold">{t("palette")}</h3>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {colors.map(([name, value]) => (
                    <li key={name} className="flex items-center gap-1.5 text-xs">
                      <span
                        className="border-border size-5 rounded-full border"
                        style={{ background: value }}
                        aria-hidden="true"
                      />
                      {name}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-sm font-semibold">{t("samples")}</h3>
                <div className="mt-2 grid grid-cols-2 gap-3">
                  {slides.map((slide, index) => (
                    <div key={index} className="overflow-hidden rounded-lg">
                      <DeckThumbnail slide={slide} template={template} topic={topic} />
                    </div>
                  ))}
                </div>
              </div>
              <Button
                type="button"
                variant="secondary"
                className="gap-2 self-start"
                onClick={() => download(template)}
              >
                <Download className="size-4" aria-hidden="true" />
                {t("download")}
              </Button>
            </article>
          );
        })}
      </section>

      <section aria-labelledby="how-title" className="flex flex-col gap-4">
        <div>
          <h2 id="how-title" className="text-lg font-bold">
            {t("how.title")}
          </h2>
          <p className="text-muted text-sm">{t("how.lead")}</p>
        </div>
        <ol className="flex flex-col gap-4">
          {steps.map((step, index) => (
            <li
              key={step.key}
              className="border-border bg-surface flex min-w-0 gap-3 rounded-xl border p-4"
            >
              <span className="bg-primary-600 grid size-7 shrink-0 place-items-center rounded-full text-sm font-bold text-white">
                {index + 1}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <h3 className="font-semibold">{t(`how.${step.key}`)}</h3>
                <p className="text-muted text-sm [overflow-wrap:anywhere]">
                  {t(`how.${step.key}Text`, PATHS)}
                </p>
                {step.code && <CodeBlock>{step.code}</CodeBlock>}
              </div>
            </li>
          ))}
        </ol>
        <p className="text-muted text-sm">{t("how.contractNote")}</p>
      </section>

      <section aria-labelledby="prompt-title" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="prompt-title" className="text-lg font-bold">
              {t("prompt.title")}
            </h2>
            <p className="text-muted text-sm">{t("prompt.lead")}</p>
          </div>
          <Button type="button" variant="secondary" className="gap-2" onClick={() => void copy()}>
            {copied ? (
              <Check className="size-4" aria-hidden="true" />
            ) : (
              <Copy className="size-4" aria-hidden="true" />
            )}
            {copied ? t("prompt.copied") : t("prompt.copy")}
          </Button>
        </div>
        <pre
          tabIndex={0}
          aria-label={t("prompt.label")}
          data-testid="ai-prompt"
          className="bg-subtle text-foreground max-h-96 overflow-auto rounded-lg p-3 text-xs leading-relaxed whitespace-pre-wrap"
        >
          {prompt}
        </pre>
      </section>
    </>
  );
}
