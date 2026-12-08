"use client";

import { useCallback, useDeferredValue, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, Presentation } from "lucide-react";
import { useTranslations } from "next-intl";
import { PageHeader } from "@/components/layout/PageHeader";
import { SlideRenderer } from "@/components/presentations/slide-renderer/SlideRenderer";
import { EmptyState } from "@/components/ui/EmptyState";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { Textarea } from "@/components/ui/Textarea";
import { ADMIN_ROUTES } from "@/lib/admin/routes";
import { Link } from "@/lib/i18n/navigation";
import {
  isSupported,
  parseDeck,
  SUPPORTED_TYPES,
  withEnding,
  type AnySlide,
} from "@/lib/presentations/slide-renderer/slides";
import { resolveTheme, type ColorFix } from "@/lib/presentations/slide-renderer/theme";
import { deckQueries } from "@/lib/template-decks/queries";
import type { SlideTypes } from "@/lib/template-decks/types";
import { cn } from "@/lib/utils/cn";
import { QueryError } from "../QueryError";

/** Boshlang'ich JSON: renderer biladigan 5 type'ning namunasi (backend registry'dan). */
function sampleText(types: SlideTypes): string {
  const slides = SUPPORTED_TYPES.map(
    (type) => types.types.find((item) => item.type === type)?.sample,
  ).filter(Boolean);
  return JSON.stringify({ slides }, null, 2);
}

const sameList = (a: string[] | undefined, b: string[]) =>
  !!a && a.length === b.length && a.every((value, index) => value === b[index]);

/**
 * HTML renderer sinov sahifasi (`/admin/html-taqdimot`): shablon temasi + JSON → slaydlar ro'yxati
 * va katta ko'rinish, JSON o'zgarishi bilan yangilanadi. PPTX oqimiga tegmaydi, hech narsa
 * saqlamaydi.
 */
export function HtmlRendererLab() {
  const t = useTranslations("slideRenderer.lab");
  const templates = useQuery(deckQueries.pptxTemplates());
  const slideTypes = useQuery(deckQueries.slideTypes());

  const themed = useMemo(
    () => (templates.data ?? []).filter((template) => template.kind === "design"),
    [templates.data],
  );
  const [picked, setPicked] = useState<string | null>(null);
  const templateId = picked ?? themed.find((template) => template.html_theme)?.id ?? "";
  const template = themed.find((item) => item.id === templateId);
  const theme = useMemo(
    () => (template?.html_theme ? resolveTheme(template.html_theme) : null),
    [template],
  );

  const [edited, setEdited] = useState<string | null>(null);
  const text = edited ?? (slideTypes.data ? sampleText(slideTypes.data) : "");
  const deferred = useDeferredValue(text);
  const parsed = useMemo(() => (deferred.trim() ? parseDeck(deferred) : null), [deferred]);
  // Taqdimotdagidek oxirida yakuniy slayd (JSON'da yozilmaydi).
  const slides: AnySlide[] = useMemo(() => (parsed?.ok ? withEnding(parsed.slides) : []), [parsed]);

  const [selected, setSelected] = useState(0);
  const current = Math.min(selected, Math.max(slides.length - 1, 0));
  const [overflow, setOverflow] = useState<Record<number, string[]>>({});
  const reportFor = useCallback(
    (index: number) => (texts: string[]) =>
      setOverflow((prev) => (sameList(prev[index], texts) ? prev : { ...prev, [index]: texts })),
    [],
  );
  const reporters = useMemo(() => slides.map((_, index) => reportFor(index)), [slides, reportFor]);

  const unsupported = slides
    .map((slide, index) => ({ slide, index }))
    .filter(({ slide }) => !isSupported(slide));
  const overflowing = Object.entries(overflow)
    .filter(([index, texts]) => Number(index) < slides.length && texts.length)
    .map(([index, texts]) => ({ index: Number(index), texts }));

  const header = (
    <PageHeader
      title={t("title")}
      description={t("lead")}
      action={
        <Link
          href={ADMIN_ROUTES.templates}
          className="text-link inline-flex items-center gap-1.5 text-sm font-semibold"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          {t("back")}
        </Link>
      }
    />
  );

  if (templates.isPending || slideTypes.isPending) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <Skeleton className="h-[480px] rounded-xl" />
      </div>
    );
  }
  if (templates.isError || slideTypes.isError) {
    const error = templates.error ?? slideTypes.error;
    return (
      <div className="flex flex-col gap-6">
        {header}
        <QueryError
          error={error}
          onRetry={() => void Promise.all([templates.refetch(), slideTypes.refetch()])}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {header}

      <div className="max-w-md">
        <Select
          label={t("template")}
          placeholder={t("templatePlaceholder")}
          options={themed.map((item) => ({
            value: item.id,
            label: item.html_theme ? item.name : t("themePending", { name: item.name }),
          }))}
          value={templateId}
          onChange={(value) => setPicked(value)}
          searchable={false}
        />
      </div>

      {!themed.length ? (
        <EmptyState icon={Presentation}>{t("noTemplates")}</EmptyState>
      ) : !theme ? (
        <EmptyState icon={Presentation}>{t("noTheme")}</EmptyState>
      ) : (
        <div className="grid gap-5 xl:grid-cols-[180px_minmax(0,1fr)_minmax(320px,400px)]">
          <ol
            aria-label={t("slides")}
            className="flex gap-3 overflow-x-auto pb-1 xl:max-h-[calc(100dvh-12rem)] xl:flex-col xl:overflow-y-auto xl:pr-1"
            data-testid="lab-thumbs"
          >
            {slides.map((slide, index) => (
              <li key={index} className="w-40 shrink-0 xl:w-full">
                <button
                  type="button"
                  onClick={() => setSelected(index)}
                  aria-current={index === current ? "true" : undefined}
                  aria-label={t("slideLabel", { number: index + 1, type: slide.type })}
                  className={cn(
                    "border-border relative block w-full overflow-hidden rounded-lg border-2 text-left",
                    index === current ? "border-primary-600" : "hover:border-primary-300",
                  )}
                >
                  <SlideRenderer slide={slide} theme={theme} onOverflow={reporters[index]} />
                  <span className="bg-surface/90 absolute top-1 left-1 rounded px-1.5 text-xs font-semibold">
                    {index + 1}
                  </span>
                  {(overflow[index]?.length ?? 0) > 0 && (
                    <AlertTriangle
                      className="text-danger absolute top-1 right-1 size-4"
                      aria-label={t("overflowBadge")}
                    />
                  )}
                </button>
              </li>
            ))}
          </ol>

          <div className="flex min-w-0 flex-col gap-4">
            {slides[current] ? (
              <SlideRenderer
                key={`${templateId}-${current}`}
                slide={slides[current]}
                theme={theme}
                className="border-border rounded-xl border shadow-sm"
              />
            ) : (
              <EmptyState icon={Presentation}>{t("empty")}</EmptyState>
            )}
            <Warnings
              unsupported={unsupported.map(({ slide, index }) => ({ index, type: slide.type }))}
              overflowing={overflowing}
              fixes={theme.fixes}
            />
          </div>

          <div className="flex flex-col gap-2">
            <Textarea
              label={t("json")}
              hint={t("jsonHint")}
              rows={28}
              spellCheck={false}
              className="font-mono text-xs"
              value={text}
              onChange={(event) => setEdited(event.target.value)}
              error={
                parsed && !parsed.ok
                  ? parsed.error === "parse"
                    ? t("parseError", { message: parsed.message ?? "" })
                    : t("shapeError")
                  : undefined
              }
              data-testid="lab-json"
            />
          </div>
        </div>
      )}
    </div>
  );
}

function Warnings({
  unsupported,
  overflowing,
  fixes,
}: {
  unsupported: { index: number; type: string }[];
  overflowing: { index: number; texts: string[] }[];
  fixes: ColorFix[];
}) {
  const t = useTranslations("slideRenderer.lab");
  if (!unsupported.length && !overflowing.length && !fixes.length) {
    return (
      <p className="text-success text-sm font-medium" role="status">
        {t("allGood")}
      </p>
    );
  }
  return (
    <section
      aria-label={t("warnings")}
      className="border-border bg-subtle flex flex-col gap-3 rounded-xl border p-4 text-sm"
      data-testid="lab-warnings"
    >
      {overflowing.length > 0 && (
        <div>
          <h2 className="text-danger font-semibold">{t("overflowTitle")}</h2>
          <ul className="mt-1 list-disc pl-5">
            {overflowing.flatMap(({ index, texts }) =>
              texts.map((text, i) => (
                <li key={`${index}-${i}`}>
                  {t("overflowItem", { number: index + 1, text: text.slice(0, 80) })}
                </li>
              )),
            )}
          </ul>
        </div>
      )}
      {unsupported.length > 0 && (
        <div>
          <h2 className="font-semibold">{t("unsupportedTitle")}</h2>
          <ul className="mt-1 list-disc pl-5">
            {unsupported.map(({ index, type }) => (
              <li key={index}>{t("unsupportedItem", { number: index + 1, type })}</li>
            ))}
          </ul>
        </div>
      )}
      {fixes.length > 0 && (
        <div>
          <h2 className="font-semibold">{t("contrastTitle")}</h2>
          <ul className="mt-1 list-disc pl-5">
            {fixes.map((fix, index) => (
              <li key={index}>
                {t("contrastItem", {
                  kind: t(`kinds.${fix.kind}`),
                  role: t(`roles.${fix.role}`),
                  from: `#${fix.from}`,
                  to: `#${fix.to}`,
                })}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
