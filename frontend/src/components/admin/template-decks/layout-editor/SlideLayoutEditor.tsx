"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Sparkles,
  Grid3x3,
  MousePointerClick,
  Presentation,
  Redo2,
  RotateCcw,
  Save,
  ScanLine,
  Undo2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/hooks/useToast";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import { ADMIN_ROUTES } from "@/lib/admin/routes";
import { Link } from "@/lib/i18n/navigation";
import {
  clampBox,
  customizedTypes as listCustomizedTypes,
  ELEMENT_DEFS,
  LAYOUT_TYPES,
  mergeLayouts,
  resolveSlideLayout,
  sameLayouts,
  type ElementLayout,
  type ElementStyle,
  type SlideLayouts,
} from "@/lib/presentations/slide-renderer/layout";
import { contrastIssues } from "@/lib/presentations/slide-renderer/layout-contrast";
import { backgroundOf, type AnySlide } from "@/lib/presentations/slide-renderer/slides";
import { resolveTheme } from "@/lib/presentations/slide-renderer/theme";
import { getTemplateDecksAdminApi } from "@/lib/template-decks/admin-api";
import { deckKeys, deckQueries } from "@/lib/template-decks/queries";
import type { PptxTemplate } from "@/lib/template-decks/types";
import { cn } from "@/lib/utils/cn";
import { LeaveDialog } from "../../edit/LeaveDialog";
import { QueryError } from "../../QueryError";
import { useAdminErrorText } from "../../useAdminErrorText";
import { CopyLayoutDialog } from "./CopyLayoutDialog";
import { RefillLayoutDialog } from "./RefillLayoutDialog";
import { ElementList } from "./ElementList";
import { ElementSettings } from "./ElementSettings";
import { LayoutCanvas } from "./LayoutCanvas";
import { TypeRail } from "./TypeRail";
import { useLayoutHistory } from "./useLayoutHistory";

/**
 * «Slayd maketi» studiyasi (`/admin/shablon-maketi`): yuqorida asboblar paneli, chapda slayd
 * turlari (jonli eskizlar), markazda sahna (foydalanuvchi ko'radigan `SlideRenderer`), o'ngda
 * elementlar va inspektor. Maket shablonda saqlanadi (`PUT templates/{id}/layouts/`); mavzu
 * JSON'i faqat matnni beradi.
 */
export function SlideLayoutEditor() {
  const t = useTranslations("slideRenderer.layout");
  const templates = useQuery(deckQueries.pptxTemplates());
  const slideTypes = useQuery(deckQueries.slideTypes());

  const designs = useMemo(
    () => (templates.data ?? []).filter((template) => template.kind === "design"),
    [templates.data],
  );
  const requested = useSearchParams().get("shablon");
  const [picked, setPicked] = useState<string | null>(null);
  const templateId =
    picked ??
    designs.find((template) => template.id === requested)?.id ??
    designs.find((template) => template.html_theme)?.id ??
    "";
  const template = designs.find((item) => item.id === templateId);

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
        <Skeleton className="h-[560px] rounded-2xl" />
      </div>
    );
  }
  if (templates.isError || slideTypes.isError) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <QueryError
          error={templates.error ?? slideTypes.error}
          onRetry={() => void Promise.all([templates.refetch(), slideTypes.refetch()])}
        />
      </div>
    );
  }

  const picker = (
    <Select
      aria-label={t("template")}
      placeholder={t("templatePlaceholder")}
      options={designs.map((item) => ({ value: item.id, label: item.name }))}
      value={templateId}
      onChange={setPicked}
      searchable={false}
      data-testid="layout-template"
    />
  );

  return (
    <div className="flex flex-col gap-6">
      {header}
      {!designs.length ? (
        <EmptyState icon={Presentation}>{t("noTemplates")}</EmptyState>
      ) : !template?.html_theme ? (
        <>
          <div className="max-w-xs">{picker}</div>
          <EmptyState icon={Presentation}>{t("noTheme")}</EmptyState>
        </>
      ) : (
        <LayoutWorkspace
          key={template.id}
          template={template}
          samples={slideTypes.data.types}
          sources={designs.filter((item) => item.id !== template.id)}
          picker={picker}
        />
      )}
    </div>
  );
}

function ToolButton({
  icon: Icon,
  label,
  onClick,
  disabled,
  pressed,
  testId,
}: {
  icon: typeof Undo2;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  pressed?: boolean;
  testId?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      data-testid={testId}
      className={cn(
        "inline-flex size-10 items-center justify-center rounded-lg transition-colors disabled:pointer-events-none disabled:opacity-40",
        pressed ? "bg-primary-50 text-primary-700" : "text-foreground hover:bg-subtle",
      )}
    >
      <Icon className="size-[18px]" aria-hidden="true" />
    </button>
  );
}

function LayoutWorkspace({
  template,
  samples,
  sources,
  picker,
}: {
  template: PptxTemplate;
  sources: PptxTemplate[];
  samples: { type: string; sample?: unknown }[];
  picker: ReactNode;
}) {
  const t = useTranslations("slideRenderer.layout");
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const errorText = useAdminErrorText();

  const [saved, setSaved] = useState<SlideLayouts>(template.slide_layouts ?? {});
  const history = useLayoutHistory(template.slide_layouts ?? {});
  const { draft } = history;
  const [type, setType] = useState(LAYOUT_TYPES[0]);
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [showGrid, setShowGrid] = useState(false);
  const [showSafe, setShowSafe] = useState(false);
  const [copyOpen, setCopyOpen] = useState(false);
  const [refillOpen, setRefillOpen] = useState(false);

  const dirty = !sameLayouts(draft, saved);
  const guard = useUnsavedChangesGuard(dirty);

  const theme = useMemo(
    () => (template.html_theme ? resolveTheme(template.html_theme) : null),
    [template.html_theme],
  );
  const slides = useMemo(() => {
    const out: Record<string, AnySlide> = {};
    for (const item of LAYOUT_TYPES) {
      const sample = samples.find((entry) => entry.type === item)?.sample;
      out[item] = (sample && typeof sample === "object" ? sample : { type: item }) as AnySlide;
    }
    return out;
  }, [samples]);
  const slide = slides[type];

  const defs = ELEMENT_DEFS[type];
  const current = useMemo(() => resolveSlideLayout(type, draft), [type, draft]);
  const canvasLayouts = useMemo(() => ({ ...draft, [type]: current }), [draft, type, current]);
  const customized = !!draft[type];
  const customizedTypes = useMemo(
    () => new Set(Object.keys(draft).filter((key) => Object.keys(draft[key]).length > 0)),
    [draft],
  );
  const selectedDef = defs.find((def) => def.key === selected);

  // Elementni o'zgartirganda butun turning maketi (standart bilan birlashgan) yoziladi —
  // saqlangach renderer standart o'zgarsa ham shu maketni chizadi.
  const update = (
    key: string,
    change: (layout: ElementLayout) => ElementLayout,
    coalesce?: string,
  ) =>
    history.set((prev) => {
      const resolved = resolveSlideLayout(type, prev);
      return { ...prev, [type]: { ...resolved, [key]: change(resolved[key]) } };
    }, coalesce);

  const save = useMutation({
    mutationFn: (layouts: SlideLayouts) =>
      getTemplateDecksAdminApi().saveTemplateLayouts(template.id, layouts),
    onSuccess: async (next) => {
      setSaved(next);
      history.replace(next);
      queryClient.setQueryData<PptxTemplate[]>(deckKeys.pptxTemplates, (list) =>
        list?.map((item) => (item.id === template.id ? { ...item, slide_layouts: next } : item)),
      );
      toast({ variant: "success", title: t("saved") });
      await queryClient.invalidateQueries({ queryKey: deckKeys.pptxTemplates });
    },
  });

  const refill = useMutation({
    mutationFn: (source: string) => getTemplateDecksAdminApi().autofillLayouts(template.id, source),
    onSuccess: async (next) => {
      const layouts = next.slide_layouts ?? {};
      setSaved(layouts);
      history.replace(layouts);
      setRefillOpen(false);
      queryClient.setQueryData<PptxTemplate[]>(deckKeys.pptxTemplates, (list) =>
        list?.map((item) => (item.id === next.id ? next : item)),
      );
      toast({ variant: "success", title: t("refill.done") });
      await queryClient.invalidateQueries({ queryKey: deckKeys.pptxTemplates });
    },
  });
  const refillSources = sources.filter(
    (item) => listCustomizedTypes(item.slide_layouts).length > 0,
  );
  const refillDefault =
    refillSources.find((item) => item.id === template.layout_source_id)?.id ??
    refillSources.find((item) => item.is_base_layout)?.id ??
    "";

  const resetType = () =>
    history.set((prev) => {
      const { [type]: _removed, ...rest } = prev;
      void _removed;
      return rest;
    });

  // Ctrl+Z / Ctrl+Shift+Z (Ctrl+Y) / Ctrl+S; matn maydonida brauzerning o'z qaytarishi qoladi.
  const doSave = () => dirty && !save.isPending && save.mutate(draft);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      const key = event.key.toLowerCase();
      if (key === "s") {
        event.preventDefault();
        doSave();
        return;
      }
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable=true]")) return;
      if (key === "z" && !event.shiftKey) {
        event.preventDefault();
        history.undo();
      } else if ((key === "z" && event.shiftKey) || key === "y") {
        event.preventDefault();
        history.redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!theme) return null;
  const kind = theme[backgroundOf(slide)];
  const issues = contrastIssues(draft, theme);
  const typeIssues = new Set(issues.filter((issue) => issue.type === type).map((i) => i.key));

  return (
    <div
      className="border-border bg-surface flex flex-col overflow-hidden rounded-2xl border shadow-sm"
      data-testid="layout-studio"
    >
      {/* Asboblar paneli */}
      <div className="border-border flex flex-wrap items-center gap-x-1 gap-y-2 border-b px-3 py-2">
        <div className="w-52 shrink-0">{picker}</div>
        <span className="bg-border mx-2 hidden h-6 w-px sm:block" aria-hidden="true" />
        <ToolButton
          icon={Undo2}
          label={t("undo")}
          onClick={history.undo}
          disabled={!history.canUndo}
          testId="layout-undo"
        />
        <ToolButton
          icon={Redo2}
          label={t("redo")}
          onClick={history.redo}
          disabled={!history.canRedo}
          testId="layout-redo"
        />
        <span className="bg-border mx-2 hidden h-6 w-px sm:block" aria-hidden="true" />
        <ToolButton
          icon={Grid3x3}
          label={t("grid")}
          pressed={showGrid}
          onClick={() => setShowGrid((v) => !v)}
          testId="layout-grid"
        />
        <ToolButton
          icon={ScanLine}
          label={t("safeArea")}
          pressed={showSafe}
          onClick={() => setShowSafe((v) => !v)}
          testId="layout-safe"
        />

        <span className="bg-border mx-2 hidden h-6 w-px sm:block" aria-hidden="true" />
        <Button
          type="button"
          variant="ghost"
          disabled={sources.length === 0}
          onClick={() => setCopyOpen(true)}
          data-testid="layout-copy"
        >
          <Copy className="size-4" aria-hidden="true" />
          {t("copy.open")}
        </Button>

        <Button
          type="button"
          variant="ghost"
          disabled={refillSources.length === 0}
          onClick={() => setRefillOpen(true)}
          data-testid="layout-refill"
        >
          <Sparkles className="size-4" aria-hidden="true" />
          {t("refill.open")}
        </Button>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <p
            role="status"
            className={cn(
              "flex items-center gap-1.5 text-sm",
              dirty ? "text-danger font-semibold" : "text-muted",
            )}
            data-testid="layout-status"
          >
            {dirty ? (
              <span className="bg-danger size-2 rounded-full" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="size-4" aria-hidden="true" />
            )}
            {dirty ? t("unsaved") : t("upToDate")}
          </p>
          <Button
            type="button"
            variant="ghost"
            disabled={!customized || save.isPending}
            onClick={resetType}
            data-testid="layout-reset"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            {t("reset")}
          </Button>
          <Button
            type="button"
            disabled={!dirty}
            loading={save.isPending}
            onClick={doSave}
            data-testid="layout-save"
          >
            <Save className="size-4" aria-hidden="true" />
            {t("save")}
          </Button>
        </div>
      </div>
      {template.layout_fill === "auto" && !dirty && (
        <p
          role="status"
          className="bg-primary-50 text-primary-700 flex items-center gap-2 border-b px-4 py-2 text-sm"
          data-testid="layout-autofilled"
        >
          <Sparkles className="size-4 shrink-0" aria-hidden="true" />
          {t("refill.autofilled")}
        </p>
      )}
      {issues.length > 0 && (
        <p
          role="alert"
          className="bg-accent-soft text-accent-soft-foreground flex items-start gap-2 border-b px-4 py-2 text-sm"
          data-testid="layout-contrast-warning"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            {t("contrast.warning", { count: issues.length })}{" "}
            {issues
              .map((issue) => `${issue.type}.${issue.key} (${issue.ratio.toFixed(1)})`)
              .join(", ")}
          </span>
        </p>
      )}
      {save.isError && (
        <p role="alert" className="text-danger border-border border-b px-4 py-2 text-sm">
          {errorText(save.error) || t("saveFailed")}
        </p>
      )}

      <div className="grid lg:h-[calc(100dvh-14rem)] lg:min-h-[540px] lg:grid-cols-[232px_minmax(0,1fr)_330px] xl:grid-cols-[272px_minmax(0,1fr)_340px]">
        {/* Slayd turlari */}
        <aside
          aria-label={t("slideType")}
          className="border-border order-3 overflow-y-auto border-t p-3 lg:order-1 lg:border-t-0 lg:border-r"
        >
          <TypeRail
            current={type}
            onSelect={(next) => {
              setType(next);
              setSelected(null);
            }}
            customized={customizedTypes}
            slides={slides}
            theme={theme}
            layouts={draft}
          />
        </aside>

        {/* Sahna */}
        <section
          aria-label={t("preview")}
          className="bg-subtle order-1 flex min-w-0 flex-col items-center justify-center gap-4 [background-image:radial-gradient(var(--color-border)_1px,transparent_1px)] [background-size:18px_18px] p-4 lg:order-2 lg:p-6"
        >
          <LayoutCanvas
            slide={slide}
            theme={theme}
            type={type}
            layouts={canvasLayouts}
            selected={selected}
            onSelect={setSelected}
            onBox={(key, box, coalesce) =>
              update(key, (layout) => ({ ...layout, ...box }), coalesce)
            }
            showGrid={showGrid}
            showSafe={showSafe}
            safeArea={kind.safeArea}
            hovered={hovered}
            onHover={setHovered}
          />
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
            <span
              className="bg-surface border-border rounded-full border px-3 py-1 font-mono text-xs font-semibold"
              data-testid="layout-state-chip"
            >
              {type}
              <span
                className={cn(
                  "ml-2 font-sans font-normal",
                  customized ? "text-primary-700" : "text-muted",
                )}
                data-testid="layout-state"
              >
                {customized ? t("custom") : t("standard")}
              </span>
            </span>
            <p className="text-muted text-xs">{t("shortcuts")}</p>
          </div>
          {!customized && (
            <p className="text-muted max-w-xl text-center text-xs">{t("standardHint")}</p>
          )}
        </section>

        {/* Inspektor */}
        <aside
          aria-label={t("settings")}
          className="border-border order-2 flex flex-col gap-4 overflow-y-auto border-t p-4 lg:order-3 lg:border-t-0 lg:border-l"
        >
          <section aria-label={t("layers")} className="flex flex-col gap-1.5">
            <h3 className="text-sm font-bold">{t("layers")}</h3>
            <ElementList
              defs={defs}
              layouts={current}
              selected={selected}
              onSelect={setSelected}
              onHover={setHovered}
              problems={typeIssues}
              onToggleVisible={(key) =>
                update(key, (layout) => ({ ...layout, visible: !layout.visible }))
              }
            />
          </section>
          <div className="border-border border-t pt-4">
            {selectedDef ? (
              <ElementSettings
                key={`${type}.${selectedDef.key}`}
                def={selectedDef}
                layout={current[selectedDef.key]}
                kind={kind}
                contrastProblem={typeIssues.has(selectedDef.key)}
                onBox={(box) =>
                  update(
                    selectedDef.key,
                    (layout) => ({ ...layout, ...clampBox({ ...layout, ...box }) }),
                    `box:${type}.${selectedDef.key}`,
                  )
                }
                onVisible={(visible) =>
                  update(selectedDef.key, (layout) => ({ ...layout, visible }))
                }
                onStyle={(patch: Partial<ElementStyle>) =>
                  update(
                    selectedDef.key,
                    (layout) => ({ ...layout, style: { ...layout.style, ...patch } }),
                    `style:${type}.${selectedDef.key}.${Object.keys(patch).join(",")}`,
                  )
                }
              />
            ) : (
              <div className="text-muted flex flex-col items-center gap-2 py-8 text-center text-sm">
                <MousePointerClick className="size-7" aria-hidden="true" />
                {t("selectHint")}
              </div>
            )}
          </div>
        </aside>
      </div>
      <CopyLayoutDialog
        open={copyOpen}
        onOpenChange={setCopyOpen}
        sources={sources}
        draft={draft}
        onApply={(source, types) => history.set((prev) => mergeLayouts(prev, source, types))}
      />
      <RefillLayoutDialog
        open={refillOpen}
        onOpenChange={(next) => {
          setRefillOpen(next);
          if (!next) refill.reset();
        }}
        sources={refillSources}
        defaultSource={refillDefault}
        hasLayout={Object.keys(saved).length > 0}
        dirty={dirty}
        pending={refill.isPending}
        error={refill.isError ? errorText(refill.error) || t("refill.failed") : undefined}
        onConfirm={(source) => refill.mutate(source)}
      />
      <LeaveDialog open={!!guard.pendingHref} onStay={guard.stay} onLeave={guard.leave} />
    </div>
  );
}
