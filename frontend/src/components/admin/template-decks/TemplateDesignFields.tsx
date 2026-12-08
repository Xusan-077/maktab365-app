"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  Controller,
  type Control,
  type DeepPartial,
  type FieldError,
  type FieldErrors,
  type UseFormRegister,
} from "react-hook-form";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Switch } from "@/components/ui/Switch";
import type { PptxTemplate, SafeAreaEdges, TemplateDesign } from "@/lib/template-decks/types";
import { cn } from "@/lib/utils/cn";
import {
  BORDER_WIDTHS,
  COLOR_ROLES,
  DESIGN_KINDS,
  type ColorRole,
  type DesignKind,
  type TemplateDesignValues,
} from "@/lib/validation/template-design";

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

/** Brauzerda shrift bo'lmasa — serif emas, oddiy sans-serif. */
const fontStack = (font?: string) => (font ? `"${font}", sans-serif` : undefined);

/** Ixtiyoriy rang: bo'sh — «Avtomatik» (shablondan), tanlansa — rang va tozalash tugmasi. */
function OptionalColor({
  label,
  value,
  fallback,
  onChange,
  testId,
}: {
  label: string;
  value: string;
  /** «Tanlash» bosilganda boshlang'ich rang. */
  fallback: string;
  onChange: (value: string) => void;
  testId: string;
}) {
  const t = useTranslations("templateDecks.admin.templates.design");
  return (
    <div className="flex min-w-0 items-center justify-between gap-2 text-sm">
      <span className="min-w-0 truncate">{label}</span>
      {value ? (
        <span className="flex shrink-0 items-center gap-1.5">
          <input
            type="color"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            aria-label={label}
            className="border-border h-8 w-10 cursor-pointer rounded-md border bg-transparent"
            data-testid={testId}
          />
          <span className="w-16 font-mono text-xs">{value.toUpperCase()}</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="size-8 p-0"
            onClick={() => onChange("")}
            aria-label={t("colorReset", { name: label })}
          >
            <X className="size-4" aria-hidden="true" />
          </Button>
        </span>
      ) : (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => onChange(fallback)}
          data-testid={`${testId}-pick`}
        >
          {t("colorAuto")}
        </Button>
      )}
    </div>
  );
}

/**
 * Tanlangan shrift va ranglarning taxminiy ko'rinishi (fon shablondan — bu yerda neytral).
 * Shrift brauzerda bo'lmasa, o'xshashi bilan chiqadi; PDF serverdagi shrift bilan chiziladi.
 */
function StylePreview({
  colors,
  headingFont,
  bodyFont,
  border,
  label,
  heading,
  text,
  card,
}: {
  colors: Partial<Record<ColorRole, string>>;
  headingFont?: string;
  bodyFont?: string;
  border: number;
  label: string;
  heading: string;
  text: string;
  card: string;
}) {
  return (
    <div
      role="img"
      aria-label={label}
      className="border-border bg-subtle flex flex-col gap-2 rounded-lg border p-3"
    >
      <span
        className="text-foreground text-base font-bold"
        style={{ color: colors.heading || undefined, fontFamily: fontStack(headingFont) }}
      >
        {heading}
      </span>
      <span
        className="text-muted text-xs"
        style={{ color: colors.text || undefined, fontFamily: fontStack(bodyFont) }}
      >
        {text}
      </span>
      <span
        className="bg-surface text-foreground rounded-md p-2 text-xs"
        style={{
          background: colors.card || undefined,
          color: colors.card_text || undefined,
          fontFamily: fontStack(bodyFont),
          border:
            border > 0
              ? `${border}px solid ${colors.border || "var(--color-primary-600)"}`
              : undefined,
        }}
      >
        {card}
      </span>
    </div>
  );
}

/** `useWatch({ control })` natijasi. */
type Watched = DeepPartial<TemplateDesignValues>;

/**
 * Shablon sozlamasi maydonlari (`templateDesignSchema` formasi): titul va oddiy slayd uchun
 * xavfsiz hudud, matn ohangi va ranglar, shriftlar, karta chegarasi, ajratilgan rang. Sozlama
 * dialogi va «Shablon ko'rigi» sahifasi bir xil maydonlardan foydalanadi. `stacked` — tor panel
 * (turlar ustma-ust, namuna kartasiz: ko'rik sahifasida haqiqiy slaydlar ko'rinib turadi).
 */
export function TemplateDesignFields({
  control,
  register,
  errors,
  watched,
  template,
  design,
  stacked = false,
}: {
  control: Control<TemplateDesignValues>;
  register: UseFormRegister<TemplateDesignValues>;
  errors: FieldErrors<TemplateDesignValues>;
  watched: Watched;
  template: PptxTemplate;
  design: TemplateDesign;
  stacked?: boolean;
}) {
  const t = useTranslations("templateDecks.admin.templates.design");
  const tr = t as unknown as (key: string, values?: Record<string, string | number>) => string;
  const message = (error: FieldError | undefined) =>
    error?.message
      ? tr(`errors.${error.message}`, { min: 20, max: design.slide_count })
      : undefined;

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
        <div className="flex flex-col gap-2" data-testid={`design-${kind}-colors`}>
          <span className="text-sm font-semibold">{t("colors.title")}</span>
          {COLOR_ROLES.map((role) => (
            <Controller
              key={role}
              control={control}
              name={`colors.${kind}.${role}`}
              render={({ field }) => (
                <OptionalColor
                  label={t(`colors.${role}`)}
                  value={field.value ?? ""}
                  fallback={watched.accent ?? "#1554D1"}
                  onChange={field.onChange}
                  testId={`design-${kind}-${role}`}
                />
              )}
            />
          ))}
          <p className="text-muted text-xs">{t("colors.hint")}</p>
        </div>
        {!stacked && (
          <StylePreview
            colors={watched.colors?.[kind] ?? {}}
            headingFont={watched.headingFont}
            bodyFont={watched.bodyFont}
            border={Number(watched.borderWidth ?? 0)}
            label={t("stylePreview")}
            heading={t("sample.heading")}
            text={t("sample.text")}
            card={t("sample.card")}
          />
        )}
      </fieldset>
    );
  };

  return (
    <>
      <div className={cn("grid gap-3", !stacked && "md:grid-cols-2")}>
        {DESIGN_KINDS.map(kindSection)}
      </div>

      <fieldset className="border-border flex flex-col gap-3 rounded-xl border p-3">
        <legend className="px-1 font-semibold">{t("fonts.title")}</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {(["headingFont", "bodyFont"] as const).map((name) => (
            <Controller
              key={name}
              control={control}
              name={name}
              render={({ field }) => (
                <Select
                  label={t(`fonts.${name}`)}
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  options={[
                    { value: "", label: t("fonts.auto") },
                    ...template.font_choices.map((font) => ({ value: font, label: font })),
                  ]}
                />
              )}
            />
          ))}
        </div>
        <p className="text-muted text-xs">{t("fonts.hint")}</p>
        <Controller
          control={control}
          name="borderWidth"
          render={({ field }) => (
            <SegmentedControl
              legend={t("border.title")}
              value={field.value}
              onChange={field.onChange}
              options={BORDER_WIDTHS.map((width) => ({
                value: width,
                label: t(`border.w${width}`),
                testId: `design-border-${width}`,
              }))}
            />
          )}
        />
      </fieldset>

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
            {/* Boshqariladigan: `register` bilan rang maydoni ochilganda qora (#000000) qolardi. */}
            <Controller
              control={control}
              name="accent"
              render={({ field }) => (
                <input
                  type="color"
                  className="border-border h-10 w-16 cursor-pointer rounded-lg border bg-transparent"
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  aria-label={t("accent")}
                  data-testid="design-accent"
                />
              )}
            />
            <span className="font-mono">{watched.accent?.toUpperCase()}</span>
            <span className="text-muted">{t("accentHint")}</span>
          </label>
        )}
      </fieldset>
    </>
  );
}
