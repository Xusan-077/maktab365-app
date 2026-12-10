"use client";

import type { ComponentType, ReactNode } from "react";
import {
  AlignCenter,
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignLeft,
  AlignRight,
  AlignStartHorizontal,
  AlignStartVertical,
  Italic,
  Move,
  Palette,
  Type,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Switch } from "@/components/ui/Switch";
import {
  clampBox,
  fontPx,
  round,
  type ElementDef,
  type ElementLayout,
  type ElementStyle,
  type TextAlign,
} from "@/lib/presentations/slide-renderer/layout";
import type { ResolvedKind } from "@/lib/presentations/slide-renderer/theme";
import { cn } from "@/lib/utils/cn";
import { ColorField } from "./ColorField";
import { FontPicker } from "./FontPicker";
import { elementLabel } from "./labels";

const WEIGHTS = [400, 500, 600, 700, 800] as const;
const ALIGNS: { value: TextAlign; icon: ComponentType<{ className?: string }>; key: string }[] = [
  { value: "left", icon: AlignLeft, key: "alignLeft" },
  { value: "center", icon: AlignCenter, key: "alignCenter" },
  { value: "right", icon: AlignRight, key: "alignRight" },
];

function Section({
  icon: Icon,
  title,
  children,
}: {
  icon: ComponentType<{ className?: string }>;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="border-border flex flex-col gap-3 border-t py-4 first:border-t-0 first:pt-0">
      <h4 className="flex items-center gap-2 text-sm font-bold">
        <Icon className="text-muted size-4" aria-hidden="true" />
        {title}
      </h4>
      {children}
    </section>
  );
}

function Num({
  label,
  value,
  onChange,
  min,
  max,
  step = 0.1,
  suffix = "",
  testId,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  testId: string;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="text-muted text-xs font-medium">{label}</span>
      <span className="border-border bg-surface focus-within:ring-ring flex items-center rounded-lg border focus-within:ring-2">
        <input
          type="number"
          inputMode="decimal"
          value={Number.isFinite(value) ? value : ""}
          min={min}
          max={max}
          step={step}
          data-testid={testId}
          onChange={(event) => {
            const next = event.target.valueAsNumber;
            if (Number.isFinite(next)) onChange(next);
          }}
          className="min-h-10 w-full min-w-0 bg-transparent px-2.5 text-sm tabular-nums outline-none"
        />
        {suffix && <span className="text-muted pr-2.5 text-xs">{suffix}</span>}
      </span>
    </label>
  );
}

function Slider({
  label,
  value,
  onChange,
  min,
  max,
  step,
  testId,
  suffix,
  hint,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step: number;
  testId: string;
  suffix?: string;
  hint?: string;
}) {
  // Qo'lda yozilgan qiymat ham slayder chegarasida qoladi: aks holda sahna uni qabul qilib,
  // saqlashda server (`deck/layouts.py` chegaralari) rad etardi.
  const set = (next: number) => onChange(Math.min(Math.max(next, min), max));
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-end justify-between gap-3">
        <span className="text-sm font-medium">{label}</span>
        <div className="w-24">
          <Num
            label=""
            value={value}
            onChange={set}
            min={min}
            max={max}
            step={step}
            suffix={suffix ?? ""}
            testId={testId}
          />
        </div>
      </div>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={Math.min(Math.max(value, min), max)}
        onChange={(event) => set(Number(event.target.value))}
        className="accent-primary-600 h-6 w-full cursor-pointer"
      />
      {hint && <span className="text-muted text-xs">{hint}</span>}
    </div>
  );
}

const iconButton =
  "inline-flex size-10 items-center justify-center rounded-lg border transition-colors";

/** O'ng panel: tanlangan elementning joylashuvi va matn uslubi (bo'limlar bo'yicha). */
export function ElementSettings({
  def,
  layout,
  kind,
  contrastProblem,
  onBox,
  onVisible,
  onStyle,
}: {
  def: ElementDef;
  layout: ElementLayout;
  kind: ResolvedKind;
  /** Matn rangi fonga nisbatan kontrasti past (WCAG 4.5). */
  contrastProblem?: boolean;
  onBox: (box: Pick<ElementLayout, "x" | "y" | "w" | "h">) => void;
  onVisible: (visible: boolean) => void;
  onStyle: (patch: Partial<ElementStyle>) => void;
}) {
  const t = useTranslations("slideRenderer.layout");
  const style = layout.style ?? {};
  const box = { x: layout.x, y: layout.y, w: layout.w, h: layout.h };
  const setBox = (patch: Partial<typeof box>) => onBox(clampBox({ ...box, ...patch }));

  const family = style.fontFamily ?? (def.font === "heading" ? kind.headingFont : kind.bodyFont);
  const color = (style.color ?? kind.colors[def.role]).toUpperCase();
  const weight = style.fontWeight ?? def.style.fontWeight;
  const italic = (style.fontStyle ?? def.style.fontStyle) === "italic";
  const align = style.textAlign ?? def.style.textAlign;
  const size = style.fontSize ?? def.style.fontSize;

  const place: { icon: ComponentType<{ className?: string }>; key: string; run: () => void }[] = [
    { icon: AlignStartVertical, key: "placeLeft", run: () => setBox({ x: 0 }) },
    {
      icon: AlignCenterVertical,
      key: "centerH",
      run: () => setBox({ x: round((100 - layout.w) / 2) }),
    },
    { icon: AlignEndVertical, key: "placeRight", run: () => setBox({ x: round(100 - layout.w) }) },
    { icon: AlignStartHorizontal, key: "placeTop", run: () => setBox({ y: 0 }) },
    {
      icon: AlignCenterHorizontal,
      key: "centerV",
      run: () => setBox({ y: round((100 - layout.h) / 2) }),
    },
    {
      icon: AlignEndHorizontal,
      key: "placeBottom",
      run: () => setBox({ y: round(100 - layout.h) }),
    },
  ];

  const swatches = [
    { value: `#${kind.colors.heading.replace("#", "")}`, label: t("swatchHeading") },
    { value: `#${kind.colors.text.replace("#", "")}`, label: t("swatchText") },
    { value: `#${kind.colors.accentText.replace("#", "")}`, label: t("swatchAccent") },
    { value: `#${kind.colors.muted.replace("#", "")}`, label: t("swatchMuted") },
    { value: "#FFFFFF", label: t("swatchWhite") },
    { value: "#000000", label: t("swatchBlack") },
  ];

  return (
    <div className="flex flex-col" data-testid="element-settings">
      <h3 className="mb-4 text-lg font-bold">{elementLabel(t, def)}</h3>

      <Section icon={Move} title={t("position")}>
        <div className="grid grid-cols-2 gap-2">
          <Num
            label={t("x")}
            value={layout.x}
            min={0}
            max={99}
            testId="field-x"

            onChange={(v) => setBox({ x: round(v) })}
          />
          <Num
            label={t("y")}
            value={layout.y}
            min={0}
            max={99}
            testId="field-y"

            onChange={(v) => setBox({ y: round(v) })}
          />
          <Num
            label={t("width")}
            value={layout.w}
            min={1}
            max={100}
            testId="field-w"

            onChange={(v) => setBox({ w: round(v) })}
          />
          <Num
            label={t("height")}
            value={layout.h}
            min={1}
            max={100}
            testId="field-h"

            onChange={(v) => setBox({ h: round(v) })}
          />
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("placement")}>
          {place.map(({ icon: Icon, key, run }) => (
            <button
              key={key}
              type="button"
              onClick={run}
              aria-label={t(key)}
              title={t(key)}
              data-testid={key === "centerH" ? "center-h" : key === "centerV" ? "center-v" : key}
              className={cn(iconButton, "border-border bg-surface hover:bg-subtle")}
            >
              <Icon className="size-4" />
            </button>
          ))}
        </div>
        <Switch
          checked={layout.visible}
          onCheckedChange={onVisible}
          label={t("visible")}
          testId="field-visible"
        />
      </Section>

      <Section icon={Type} title={t("textStyle")}>
        <FontPicker
          value={family}
          label={t("font")}
          sample={t("fontSample")}
          onChange={(name) => onStyle({ fontFamily: name })}
        />
        <Slider
          label={t("size")}
          value={round(size)}
          min={0.8}
          max={10}
          step={0.1}
          testId="field-size"
          hint={t("sizeHint", { px: Math.round(fontPx(size)) })}
          onChange={(v) => onStyle({ fontSize: round(v) })}
        />
        <div
          role="group"
          aria-label={t("weight")}
          className="grid grid-cols-5 gap-1.5"
          data-testid="field-weight"
        >
          {WEIGHTS.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={weight === value}
              title={t(`weights.${value}`)}
              aria-label={t(`weights.${value}`)}
              onClick={() => onStyle({ fontWeight: value })}
              style={{ fontWeight: value }}
              className={cn(
                "min-h-10 rounded-lg border text-base",
                weight === value
                  ? "border-primary-600 bg-primary-50"
                  : "border-border bg-surface hover:bg-subtle",
              )}
            >
              Aa
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <div role="group" aria-label={t("align")} className="flex gap-1.5">
            {ALIGNS.map(({ value, icon: Icon, key }) => (
              <button
                key={value}
                type="button"
                aria-pressed={align === value}
                aria-label={t(key)}
                title={t(key)}
                onClick={() => onStyle({ textAlign: value })}
                data-testid={`align-${value}`}
                className={cn(
                  iconButton,
                  align === value
                    ? "border-primary-600 bg-primary-50"
                    : "border-border bg-surface hover:bg-subtle",
                )}
              >
                <Icon className="size-4" />
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-pressed={italic}
            aria-label={t("italic")}
            title={t("italic")}
            onClick={() => onStyle({ fontStyle: italic ? "normal" : "italic" })}
            data-testid="field-italic"
            className={cn(
              iconButton,
              "ml-auto",
              italic
                ? "border-primary-600 bg-primary-50"
                : "border-border bg-surface hover:bg-subtle",
            )}
          >
            <Italic className="size-4" />
          </button>
        </div>
        <Slider
          label={t("lineHeight")}
          value={style.lineHeight ?? def.style.lineHeight}
          min={0.9}
          max={2}
          step={0.05}
          testId="field-line-height"
          onChange={(v) => onStyle({ lineHeight: round(v) })}
        />
        <Switch
          checked={style.autoFit !== false}
          onCheckedChange={(checked) => onStyle({ autoFit: checked })}
          label={t("autoFit")}
          testId="field-autofit"
        />
      </Section>

      <Section icon={Palette} title={t("color")}>
        <ColorField
          label={t("color")}
          hexLabel={t("colorHex")}
          customLabel={t("colorCustom")}
          value={color}
          swatches={swatches}
          onChange={(value) => onStyle({ color: value.toUpperCase() })}
        />
        {contrastProblem && (
          <p role="alert" className="text-danger text-xs" data-testid="field-contrast-warning">
            {t("contrast.field")}
          </p>
        )}
      </Section>
    </div>
  );
}
