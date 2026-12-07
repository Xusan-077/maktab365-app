"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Controller, useForm, useWatch, type FieldError, type Resolver } from "react-hook-form";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Switch } from "@/components/ui/Switch";
import { useToast } from "@/hooks/useToast";
import { getTemplateDecksAdminApi } from "@/lib/template-decks/admin-api";
import { deckKeys } from "@/lib/template-decks/queries";
import type { PptxTemplate, SafeAreaEdges, TemplateDesign } from "@/lib/template-decks/types";
import {
  DESIGN_KINDS,
  designFormValues,
  designPatch,
  templateDesignSchema,
  type DesignKind,
  type TemplateDesignValues,
} from "@/lib/validation/template-design";
import { useAdminErrorText } from "../useAdminErrorText";

const EDGES = ["left", "top", "right", "bottom"] as const;

/** Slayd eskizi: matn chiziladigan xavfsiz hudud (chetlardan foizda). */
function SafeAreaPreview({ edges, label }: { edges: Partial<SafeAreaEdges>; label: string }) {
  const value = (key: (typeof EDGES)[number]) => Math.min(Math.max(Number(edges[key]) || 0, 0), 80);
  return (
    <div
      role="img"
      aria-label={label}
      className="border-border bg-subtle relative aspect-video w-full overflow-hidden rounded-lg border"
    >
      <div
        className="border-primary-600 bg-primary-soft/60 absolute rounded border-2 border-dashed"
        style={{
          left: `${value("left")}%`,
          top: `${value("top")}%`,
          right: `${value("right")}%`,
          bottom: `${value("bottom")}%`,
        }}
      />
    </div>
  );
}

/**
 * Yangi tizim shabloni sozlamasi: titul va oddiy slayd uchun xavfsiz hudud va matn ohangi,
 * ajratilgan rang (avtomatik — shablon yoki fon rasmidan), Canva faylida fon slaydlari.
 * Saqlansa shu shablondagi taqdimotlar qayta tayyorlanadi.
 */
export function PptxTemplateDesignDialog({
  template,
  design,
  open,
  onOpenChange,
}: {
  template: PptxTemplate;
  design: TemplateDesign;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("templateDecks.admin.templates.design");
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const errorText = useAdminErrorText();

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<TemplateDesignValues>({
    resolver: yupResolver(templateDesignSchema) as unknown as Resolver<TemplateDesignValues>,
    defaultValues: designFormValues(design),
  });
  const watched = useWatch({ control });

  const save = useMutation({
    mutationFn: (values: TemplateDesignValues) =>
      getTemplateDecksAdminApi().updateTemplateDesign(template.id, designPatch(values, design)),
    onSuccess: async (next) => {
      toast({
        variant: "success",
        title: t("saved"),
        description: template.deck_count > 0 ? t("rerender", { count: template.deck_count }) : "",
      });
      await queryClient.invalidateQueries({ queryKey: deckKeys.pptxTemplates });
      if (next.design) reset(designFormValues(next.design));
      onOpenChange(false);
    },
  });

  const close = () => {
    reset(designFormValues(design));
    save.reset();
    onOpenChange(false);
  };

  const tr = t as unknown as (key: string, values?: Record<string, string | number>) => string;
  const message = (error: FieldError | undefined) =>
    error?.message
      ? tr(`errors.${error.message}`, { min: 20, max: design.slide_count })
      : undefined;
  const slideCount = design.slide_count;
  const slideError = (error: FieldError | undefined, value: number | undefined) =>
    message(error) ??
    (slideCount && value && value > slideCount
      ? t("errors.slide", { max: slideCount })
      : undefined);

  const kindSection = (kind: DesignKind) => {
    const toneName = kind === "title" ? "titleTone" : "contentTone";
    const areaError = errors[kind]?.root ?? (errors[kind] as FieldError | undefined);
    return (
      <fieldset
        key={kind}
        className="border-border flex min-w-0 flex-col gap-3 rounded-xl border p-3"
      >
        <legend className="px-1 font-semibold">{t(`kinds.${kind}`)}</legend>
        <SafeAreaPreview edges={watched[kind] ?? {}} label={t("previewLabel")} />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {EDGES.map((edge) => (
            <Input
              key={edge}
              type="number"
              inputMode="decimal"
              min={0}
              max={80}
              step={0.5}
              label={t(`edges.${edge}`)}
              {...register(`${kind}.${edge}`, { valueAsNumber: true })}
              error={message(errors[kind]?.[edge])}
              data-testid={`design-${kind}-${edge}`}
            />
          ))}
        </div>
        {areaError?.message && (
          <p role="alert" className="text-danger text-sm">
            {message(areaError)}
          </p>
        )}
        <Controller
          control={control}
          name={toneName}
          render={({ field }) => (
            <SegmentedControl
              legend={t("tone")}
              value={field.value}
              onChange={field.onChange}
              options={[
                { value: "light", label: t("tones.light"), testId: `design-${kind}-light` },
                { value: "dark", label: t("tones.dark"), testId: `design-${kind}-dark` },
              ]}
            />
          )}
        />
      </fieldset>
    );
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : close())}
      title={t("title", { name: template.name })}
      description={t("lead")}
      className="sm:max-w-3xl"
    >
      <form
        onSubmit={handleSubmit((values) => save.mutate(values))}
        noValidate
        className="flex flex-col gap-4"
        data-testid="design-form"
      >
        <p className="text-muted text-sm">
          {design.mode === "slides" ? t("modeSlides", { count: slideCount }) : t("modeLayouts")}
        </p>
        {design.mode === "slides" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              type="number"
              min={1}
              max={slideCount || undefined}
              label={t("titleSlide")}
              hint={t("slideHint", { max: slideCount })}
              {...register("titleSlide", { valueAsNumber: true })}
              error={slideError(errors.titleSlide, watched.titleSlide)}
            />
            <Input
              type="number"
              min={1}
              max={slideCount || undefined}
              label={t("contentSlide")}
              hint={t("slideHint", { max: slideCount })}
              {...register("contentSlide", { valueAsNumber: true })}
              error={slideError(errors.contentSlide, watched.contentSlide)}
            />
          </div>
        )}

        <div className="grid gap-3 md:grid-cols-2">{DESIGN_KINDS.map(kindSection)}</div>

        <fieldset className="border-border flex flex-col gap-3 rounded-xl border p-3">
          <legend className="px-1 font-semibold">{t("accent")}</legend>
          <Controller
            control={control}
            name="autoAccent"
            render={({ field }) => (
              <Switch
                checked={field.value}
                onCheckedChange={field.onChange}
                label={t("autoAccent")}
                description={t("autoAccentHint")}
              />
            )}
          />
          {!watched.autoAccent && (
            <label className="flex items-center gap-3 text-sm">
              <input
                type="color"
                className="border-border h-10 w-16 cursor-pointer rounded-lg border bg-transparent"
                {...register("accent")}
                data-testid="design-accent"
              />
              <span className="font-mono">{watched.accent?.toUpperCase()}</span>
              <span className="text-muted">{t("accentHint")}</span>
            </label>
          )}
        </fieldset>

        {save.isError && (
          <p role="alert" className="text-danger text-sm">
            {errorText(save.error)}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" onClick={close}>
            {t("cancel")}
          </Button>
          <Button type="submit" loading={save.isPending} data-testid="design-save">
            {t("save")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
