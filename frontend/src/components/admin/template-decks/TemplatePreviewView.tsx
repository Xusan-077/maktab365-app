"use client";

import { useCallback, useMemo, useState } from "react";
import { yupResolver } from "@hookform/resolvers/yup";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, CheckCircle2, Presentation } from "lucide-react";
import { useTranslations } from "next-intl";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { PageHeader } from "@/components/layout/PageHeader";
import { SlideRenderer } from "@/components/presentations/slide-renderer/SlideRenderer";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useToast } from "@/hooks/useToast";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import { ADMIN_ROUTES } from "@/lib/admin/routes";
import { Link } from "@/lib/i18n/navigation";
import {
  backgroundOf,
  SUPPORTED_TYPES,
  withEnding,
  toSupported,
  type AnySlide,
} from "@/lib/presentations/slide-renderer/slides";
import { resolveTheme, type ColorFix } from "@/lib/presentations/slide-renderer/theme";
import { getTemplateDecksAdminApi } from "@/lib/template-decks/admin-api";
import { deckKeys, deckQueries } from "@/lib/template-decks/queries";
import type {
  PptxTemplate,
  SlideTypes,
  TemplateDesign,
  TemplateThemePreviewPatch,
} from "@/lib/template-decks/types";
import { cn } from "@/lib/utils/cn";
import {
  designFormValues,
  designPatch,
  templateDesignSchema,
  type TemplateDesignValues,
} from "@/lib/validation/template-design";
import { LeaveDialog } from "../edit/LeaveDialog";
import { QueryError } from "../QueryError";
import { useAdminErrorText } from "../useAdminErrorText";
import { TemplateDesignFields } from "./TemplateDesignFields";

/** Forma o'zgarishi shuncha to'xtagach ko'rik so'raladi. */
const PREVIEW_DEBOUNCE_MS = 300;

/** Renderer biladigan har type'ning namunasi (backend registry'dan) — shu tartibda; oxirida
 * har taqdimotdagi yakuniy slayd. */
function samplesOf(types: SlideTypes): AnySlide[] {
  return withEnding(
    SUPPORTED_TYPES.flatMap((type) => {
      const sample = types.types.find((item) => item.type === type)?.sample as AnySlide | undefined;
      return sample && toSupported(sample) ? [sample] : [];
    }),
  );
}

/** Ko'rik uchun: fon slaydi tanlovi yuborilmaydi (fon rasmi bu yerda o'zgarmaydi). */
function previewPatch(values: TemplateDesignValues, design: TemplateDesign) {
  const { title_slide: _title, content_slide: _content, ...rest } = designPatch(values, design);
  void _title;
  void _content;
  return rest as TemplateThemePreviewPatch;
}

const sameList = (a: string[] | undefined, b: string[]) =>
  !!a && a.length === b.length && a.every((value, index) => value === b[index]);

/**
 * «Shablon ko'rigi» (`/admin/shablon-korigi`): shablon tanlanadi — renderer biladigan barcha
 * type'lar namunasi shu shablonda bitta ro'yxatda. Ko'rinish faqat temadan (ranglar, shriftlar,
 * fon, xavfsiz hudud) — mavzuga moslash yo'q. Sozlama o'zgarishi saqlanmasdan darhol hamma
 * slaydda ko'rinadi (`theme-preview`), «Saqlash» — shablonning o'zi (`PATCH`). Matni sig'magan
 * yoki rangi kontrastga yetmagan slayd qizil belgilanadi.
 */
export function TemplatePreviewView() {
  const t = useTranslations("slideRenderer.preview");
  const templates = useQuery(deckQueries.pptxTemplates());
  const slideTypes = useQuery(deckQueries.slideTypes());

  const designs = useMemo(
    () => (templates.data ?? []).filter((template) => template.kind === "design"),
    [templates.data],
  );
  const [picked, setPicked] = useState<string | null>(null);
  const templateId = picked ?? designs.find((template) => template.html_theme)?.id ?? "";
  const template = designs.find((item) => item.id === templateId);
  const samples = useMemo(
    () => (slideTypes.data ? samplesOf(slideTypes.data) : []),
    [slideTypes.data],
  );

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

  return (
    <div className="flex flex-col gap-6">
      {header}
      <div className="max-w-md">
        <Select
          label={t("template")}
          placeholder={t("templatePlaceholder")}
          options={designs.map((item) => ({
            value: item.id,
            label: item.html_theme ? item.name : t("themePending", { name: item.name }),
          }))}
          value={templateId}
          onChange={(value) => setPicked(value)}
          searchable={false}
          data-testid="preview-template"
        />
      </div>
      {!designs.length ? (
        <EmptyState icon={Presentation}>{t("noTemplates")}</EmptyState>
      ) : !template?.design || !template.html_theme ? (
        <EmptyState icon={Presentation}>{t("noTheme")}</EmptyState>
      ) : (
        <TemplatePreviewEditor
          key={template.id}
          template={template}
          design={template.design}
          samples={samples}
        />
      )}
    </div>
  );
}

function TemplatePreviewEditor({
  template,
  design,
  samples,
}: {
  template: PptxTemplate;
  design: TemplateDesign;
  samples: AnySlide[];
}) {
  const t = useTranslations("slideRenderer.preview");
  const td = useTranslations("templateDecks.admin.templates.design");
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const errorText = useAdminErrorText();

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<TemplateDesignValues>({
    resolver: yupResolver(templateDesignSchema) as unknown as Resolver<TemplateDesignValues>,
    defaultValues: designFormValues(design),
  });
  const watched = useWatch({ control });
  const guard = useUnsavedChangesGuard(isDirty);

  // Forma to'g'ri va o'zgargan bo'lsa — ko'rik; aks holda saqlangan tema. Qiymat va «o'zgargan»
  // belgisi birga kechiktiriladi (aks holda eski qiymat bilan ortiqcha so'rov ketadi).
  const current = useMemo(() => ({ values: watched, dirty: isDirty }), [watched, isDirty]);
  const debounced = useDebouncedValue(current, PREVIEW_DEBOUNCE_MS);
  const patch = useMemo(
    () =>
      debounced.dirty && templateDesignSchema.isValidSync(debounced.values)
        ? previewPatch(debounced.values as TemplateDesignValues, design)
        : null,
    [debounced, design],
  );
  const preview = useQuery({
    ...deckQueries.themePreview(template.id, patch ?? {}),
    enabled: patch !== null,
  });
  const raw = patch && preview.data ? preview.data : template.html_theme;
  const theme = useMemo(() => (raw ? resolveTheme(raw) : null), [raw]);

  const save = useMutation({
    mutationFn: (values: TemplateDesignValues) =>
      getTemplateDecksAdminApi().updateTemplateDesign(template.id, designPatch(values, design)),
    onSuccess: async (next) => {
      // Javobdagi tema darhol ro'yxatga — qayta so'ralguncha eski rangga qaytib ketmasin.
      queryClient.setQueryData<PptxTemplate[]>(deckKeys.pptxTemplates, (list) =>
        list?.map((item) => (item.id === next.id ? next : item)),
      );
      if (next.design) reset(designFormValues(next.design));
      toast({
        variant: "success",
        title: td("saved"),
        description: next.deck_count > 0 ? td("rerender", { count: next.deck_count }) : "",
      });
      await queryClient.invalidateQueries({ queryKey: deckKeys.pptxTemplates });
    },
  });

  const [overflow, setOverflow] = useState<Record<number, string[]>>({});
  const reportFor = useCallback(
    (index: number) => (texts: string[]) =>
      setOverflow((prev) => (sameList(prev[index], texts) ? prev : { ...prev, [index]: texts })),
    [],
  );
  const reporters = useMemo(
    () => samples.map((_, index) => reportFor(index)),
    [samples, reportFor],
  );

  if (!theme) return null;
  const problems = samples.map((slide, index) => ({
    overflow: overflow[index] ?? [],
    contrast: theme.fixes.filter((fix) => fix.kind === backgroundOf(slide)),
  }));
  const bad = problems.filter((item) => item.overflow.length || item.contrast.length).length;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
      <section aria-label={t("slides")} className="flex min-w-0 flex-col gap-4">
        <p
          role="status"
          className={cn(
            "flex items-center gap-2 text-sm font-semibold",
            bad ? "text-danger" : "text-success",
          )}
          data-testid="preview-summary"
        >
          {bad ? (
            <AlertTriangle className="size-4" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="size-4" aria-hidden="true" />
          )}
          {bad ? t("problems", { count: bad, total: samples.length }) : t("allGood")}
          {patch && <span className="text-muted font-normal">· {t("unsaved")}</span>}
          {preview.isFetching && <span className="text-muted font-normal">· {t("updating")}</span>}
        </p>
        {preview.isError && patch && (
          <p role="alert" className="text-danger text-sm">
            {errorText(preview.error)}
          </p>
        )}
        <ol className="grid gap-4 md:grid-cols-2" data-testid="preview-slides">
          {samples.map((slide, index) => (
            <SlideCard
              key={slide.type}
              slide={slide}
              theme={theme}
              overflow={problems[index].overflow}
              contrast={problems[index].contrast}
              onOverflow={reporters[index]}
            />
          ))}
        </ol>
      </section>

      <form
        onSubmit={handleSubmit((values) => save.mutate(values))}
        noValidate
        aria-label={t("settings")}
        className="flex flex-col gap-4 xl:sticky xl:top-4 xl:max-h-[calc(100dvh-2rem)] xl:self-start xl:overflow-y-auto xl:pr-1"
        data-testid="preview-form"
      >
        <TemplateDesignFields
          control={control}
          register={register}
          errors={errors}
          watched={watched}
          template={template}
          design={design}
          stacked
        />
        {save.isError && (
          <p role="alert" className="text-danger text-sm">
            {errorText(save.error)}
          </p>
        )}
        <div className="bg-background sticky bottom-0 flex flex-wrap justify-end gap-2 py-2">
          <Button
            type="button"
            variant="ghost"
            disabled={!isDirty || save.isPending}
            onClick={() => reset(designFormValues(design))}
            data-testid="preview-reset"
          >
            {t("reset")}
          </Button>
          <Button
            type="submit"
            disabled={!isDirty}
            loading={save.isPending}
            data-testid="preview-save"
          >
            {td("save")}
          </Button>
        </div>
      </form>
      <LeaveDialog open={!!guard.pendingHref} onStay={guard.stay} onLeave={guard.leave} />
    </div>
  );
}

function SlideCard({
  slide,
  theme,
  overflow,
  contrast,
  onOverflow,
}: {
  slide: AnySlide;
  theme: NonNullable<ReturnType<typeof resolveTheme>>;
  overflow: string[];
  contrast: ColorFix[];
  onOverflow: (texts: string[]) => void;
}) {
  const t = useTranslations("slideRenderer.preview");
  const tl = useTranslations("slideRenderer.lab");
  const bad = overflow.length > 0 || contrast.length > 0;
  return (
    <li
      className={cn(
        "flex min-w-0 flex-col gap-2 rounded-xl border-2 p-2",
        bad ? "border-danger bg-danger-soft" : "border-border",
      )}
      data-testid="preview-slide"
      data-type={slide.type}
      data-problem={bad ? "true" : undefined}
    >
      <div className="flex items-center justify-between gap-2 px-1">
        <span className="font-mono text-sm font-semibold">{slide.type}</span>
        {bad && (
          <span className="text-danger inline-flex items-center gap-1 text-xs font-semibold">
            <AlertTriangle className="size-3.5" aria-hidden="true" />
            {t("problem")}
          </span>
        )}
      </div>
      <SlideRenderer
        slide={slide}
        theme={theme}
        onOverflow={onOverflow}
        className="rounded-lg shadow-sm"
      />
      {bad && (
        <ul className="text-danger list-disc pl-5 text-xs">
          {overflow.map((text, index) => (
            <li key={`o${index}`}>{t("overflowItem", { text: text.slice(0, 60) })}</li>
          ))}
          {contrast.map((fix) => (
            <li key={fix.role}>
              {t("contrastItem", {
                role: tl(`roles.${fix.role}`),
                from: `#${fix.from}`,
                to: `#${fix.to}`,
              })}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
