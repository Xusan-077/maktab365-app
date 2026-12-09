"use client";

import { useRef, useState, type ComponentType } from "react";
import {
  ArrowDown,
  ArrowDownLeft,
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpLeft,
  ArrowUpRight,
  ImagePlus,
  Layers,
  RotateCcw,
  Square,
  SwatchBook,
  Upload,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import {
  backgroundFor,
  kindOfType,
  OVERLAY_MAX,
  type BackgroundFit,
  type BackgroundMode,
  themeRefs,
  themeSource,
  type TypeBackground,
} from "@/lib/presentations/slide-renderer/background";
import type { ResolvedTheme } from "@/lib/presentations/slide-renderer/theme";
import {
  BackgroundImageFailure,
  BG_ACCEPT,
  BG_INPUT_MAX_MB,
  prepareBackgroundImage,
} from "@/lib/template-decks/background-image";
import { cn } from "@/lib/utils/cn";
import { ColorField } from "./ColorField";

export interface UploadedBackground {
  path: string;
  url: string;
}

const MODES: { mode: BackgroundMode; icon: ComponentType<{ className?: string }> }[] = [
  { mode: "template", icon: Layers },
  { mode: "image", icon: ImagePlus },
  { mode: "color", icon: Square },
  { mode: "gradient", icon: SwatchBook },
];

/** CSS burchagi (0 — yuqoriga, 90 — o'ngga, 180 — pastga) → strelka; 3×3 to'r, o'rtasi bo'sh. */
const DIRECTIONS: (null | { angle: number; icon: ComponentType<{ className?: string }> })[] = [
  { angle: 315, icon: ArrowUpLeft },
  { angle: 0, icon: ArrowUp },
  { angle: 45, icon: ArrowUpRight },
  { angle: 270, icon: ArrowLeft },
  null,
  { angle: 90, icon: ArrowRight },
  { angle: 225, icon: ArrowDownLeft },
  { angle: 180, icon: ArrowDown },
  { angle: 135, icon: ArrowDownRight },
];

/**
 * «Fon» bo'limi (tanlangan slayd turi uchun): manba — shablon fonlari, o'z rasm, rang yoki
 * gradient; qo'shimcha — rasm moslashtirilishi va qoraytirish qatlami. O'zgarish darhol sahnada
 * ko'rinadi (qoralamaga yoziladi; «Saqlash» bosilguncha serverga ketmaydi).
 */
export function BackgroundSettings({
  type,
  value,
  theme,
  onChange,
  onReset,
  upload,
}: {
  type: string;
  /** Saqlangan (qoralamadagi) fon; yo'q — shablonning o'z foni. */
  value: TypeBackground | undefined;
  theme: ResolvedTheme;
  /** `undefined` — odatiy fon (yozuv olib tashlanadi). `coalesce` — ketma-ket o'zgarishni birlashtirish kaliti. */
  onChange: (next: TypeBackground | undefined, coalesce?: string) => void;
  onReset: () => void;
  upload: (file: File) => Promise<UploadedBackground>;
}) {
  const t = useTranslations("slideRenderer.layout");
  const kind = kindOfType(type);
  // Rasm yorlig'i ochilishi saqlangan qiymatni o'zgartirmaydi (rasm yuklanmaguncha).
  const [tab, setTab] = useState<BackgroundMode | null>(null);
  const mode: BackgroundMode = tab ?? value?.mode ?? "template";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const commit = (next: TypeBackground, coalesce?: string) => {
    // Odatiy shablon foni va qatlamsiz — saqlanadigan narsa yo'q.
    const isDefault = next.mode === "template" && next.ref === kind && !next.overlay;
    onChange(isDefault ? undefined : next, coalesce);
  };

  const pickMode = (next: BackgroundMode) => {
    setTab(next);
    setError(null);
    if (next === "image" || next === value?.mode) return;
    if (next === "template") return; // fon rasmi ro'yxatdan tanlanadi
    commit(backgroundFor(next, value, kind, theme));
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const prepared = await prepareBackgroundImage(file);
      const stored = await upload(prepared.file);
      commit({
        mode: "image",
        path: stored.path,
        url: stored.url,
        fit: value?.mode === "image" ? value.fit : "cover",
        surface: prepared.surface,
        ...(value?.overlay ? { overlay: value.overlay } : {}),
      });
    } catch (failure) {
      setError(
        failure instanceof BackgroundImageFailure
          ? t(`bg.errors.${failure.code}`, { size: BG_INPUT_MAX_MB })
          : t("bg.errors.failed"),
      );
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  const swatches = [
    { value: theme[kind].surface.toUpperCase(), label: t("bg.templateContent") },
    { value: "#FFFFFF", label: t("swatchWhite") },
    { value: "#000000", label: t("swatchBlack") },
    { value: theme[kind].colors.accent.toUpperCase(), label: t("swatchAccent") },
  ];
  const overlay = value?.overlay;
  const setOverlay = (next: { color: string; opacity: number } | undefined, coalesce: string) => {
    const base: TypeBackground = value ?? backgroundFor("template", undefined, kind, theme);
    const { overlay: _old, ...rest } = base;
    void _old;
    commit(
      next && next.opacity > 0 ? { ...rest, overlay: next } : (rest as TypeBackground),
      coalesce,
    );
  };

  const templateRef: string | null = value?.mode === "template" ? value.ref : value ? null : kind;

  return (
    <section aria-label={t("bg.title")} className="flex flex-col gap-3" data-testid="bg-settings">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold">{t("bg.title")}</h3>
        <span
          className={cn("text-xs", value ? "text-primary-700 font-semibold" : "text-muted")}
          data-testid="bg-state"
        >
          {value ? t("bg.custom") : t("bg.standard")}
        </span>
      </div>

      <div role="radiogroup" aria-label={t("bg.source")} className="grid grid-cols-2 gap-1.5">
        {MODES.map(({ mode: item, icon: Icon }) => (
          <button
            key={item}
            type="button"
            role="radio"
            aria-checked={mode === item}
            onClick={() => pickMode(item)}
            data-testid={`bg-mode-${item}`}
            className={cn(
              "flex min-h-10 items-center gap-2 rounded-lg border px-2.5 text-left text-sm font-medium transition-colors",
              mode === item
                ? "border-primary-600 bg-primary-50 text-primary-700"
                : "border-border hover:bg-subtle",
            )}
          >
            <Icon className="size-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{t(`bg.modes.${item}`)}</span>
          </button>
        ))}
      </div>

      {mode === "template" && (
        <div className="flex flex-col gap-2">
          <p className="text-muted text-xs">{t("bg.templatePick")}</p>
          <div
            className="grid max-h-72 grid-cols-2 gap-2 overflow-y-auto"
            data-testid="bg-template-list"
          >
            {themeRefs(theme).map((ref) => {
              const source = themeSource(theme, ref);
              if (!source) return null;
              const active = templateRef === ref;
              const number = theme.extras.find((extra) => extra.id === ref)?.number ?? 0;
              return (
                <button
                  key={ref}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setTab("template");
                    commit({ mode: "template", ref, ...(overlay ? { overlay } : {}) });
                  }}
                  data-testid={`bg-template-${ref}`}
                  className={cn(
                    "flex flex-col gap-1 overflow-hidden rounded-lg border-2 p-1 text-left",
                    active ? "border-primary-600" : "border-border hover:border-primary-300",
                  )}
                >
                  <span
                    className="aspect-video w-full rounded bg-cover bg-center"
                    style={{
                      backgroundColor: source.surface,
                      backgroundImage: source.background
                        ? `url("${source.background}")`
                        : undefined,
                    }}
                  />
                  <span className="px-1 text-xs font-medium">
                    {ref === "title"
                      ? t("bg.templateTitle")
                      : ref === "content"
                        ? t("bg.templateContent")
                        : t("bg.templateSlide", { number })}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {mode === "image" && (
        <div className="flex flex-col gap-3">
          {value?.mode === "image" && value.url ? (
            <span
              className="border-border aspect-video w-full rounded-lg border bg-cover bg-center"
              style={{ backgroundImage: `url("${value.url}")` }}
              data-testid="bg-image-preview"
            />
          ) : (
            <p className="text-muted text-xs" data-testid="bg-no-image">
              {t("bg.noImage")}
            </p>
          )}
          <input
            ref={input}
            type="file"
            accept={BG_ACCEPT}
            className="sr-only"
            tabIndex={-1}
            aria-label={t("bg.upload")}
            onChange={(event) => void onFile(event.target.files?.[0])}
            data-testid="bg-file"
          />
          <Button
            type="button"
            variant="secondary"
            loading={busy}
            onClick={() => input.current?.click()}
            data-testid="bg-upload"
          >
            <Upload className="size-4" aria-hidden="true" />
            {busy ? t("bg.uploading") : value?.mode === "image" ? t("bg.replace") : t("bg.upload")}
          </Button>
          <p className="text-muted text-xs">{t("bg.uploadHint", { size: BG_INPUT_MAX_MB })}</p>
          {error && (
            <p role="alert" className="text-danger text-xs" data-testid="bg-error">
              {error}
            </p>
          )}
          {value?.mode === "image" && (
            <div role="radiogroup" aria-label={t("bg.fit")} className="grid grid-cols-2 gap-1.5">
              {(["cover", "contain"] as BackgroundFit[]).map((fit) => (
                <button
                  key={fit}
                  type="button"
                  role="radio"
                  aria-checked={value.fit === fit}
                  onClick={() => commit({ ...value, fit })}
                  data-testid={`bg-fit-${fit}`}
                  className={cn(
                    "min-h-10 rounded-lg border px-2 text-sm font-medium",
                    value.fit === fit
                      ? "border-primary-600 bg-primary-50 text-primary-700"
                      : "border-border hover:bg-subtle",
                  )}
                >
                  {t(fit === "cover" ? "bg.fitCover" : "bg.fitContain")}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {mode === "color" && value?.mode === "color" && (
        <ColorField
          label={t("bg.color")}
          hexLabel={t("bg.colorHex")}
          customLabel={t("colorCustom")}
          value={value.color}
          swatches={swatches}
          onChange={(color) => commit({ ...value, color: color.toUpperCase() }, `bg:${type}.color`)}
        />
      )}

      {mode === "gradient" && value?.mode === "gradient" && (
        <div className="flex flex-col gap-4">
          <span
            className="border-border h-8 w-full rounded-lg border"
            style={{
              backgroundImage: `linear-gradient(${value.angle}deg, ${value.from}, ${value.to})`,
            }}
            aria-hidden="true"
          />
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-medium">{t("bg.gradientFrom")}</legend>
            <ColorField
              label={t("bg.gradientFrom")}
              hexLabel={t("bg.colorHex")}
              customLabel={t("colorCustom")}
              value={value.from}
              swatches={swatches}
              onChange={(from) => commit({ ...value, from: from.toUpperCase() }, `bg:${type}.from`)}
            />
          </fieldset>
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-medium">{t("bg.gradientTo")}</legend>
            <ColorField
              label={t("bg.gradientTo")}
              hexLabel={t("bg.colorHex")}
              customLabel={t("colorCustom")}
              value={value.to}
              swatches={swatches}
              onChange={(to) => commit({ ...value, to: to.toUpperCase() }, `bg:${type}.to`)}
            />
          </fieldset>
          <div role="radiogroup" aria-label={t("bg.direction")} className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">{t("bg.direction")}</span>
            <div className="grid w-fit grid-cols-3 gap-1">
              {DIRECTIONS.map((item, index) =>
                item ? (
                  <button
                    key={item.angle}
                    type="button"
                    role="radio"
                    aria-checked={value.angle === item.angle}
                    aria-label={t(`bg.directions.${item.angle}`)}
                    title={t(`bg.directions.${item.angle}`)}
                    onClick={() => commit({ ...value, angle: item.angle })}
                    data-testid={`bg-angle-${item.angle}`}
                    className={cn(
                      "inline-flex size-10 items-center justify-center rounded-lg border",
                      value.angle === item.angle
                        ? "border-primary-600 bg-primary-50 text-primary-700"
                        : "border-border hover:bg-subtle",
                    )}
                  >
                    <item.icon className="size-4" />
                  </button>
                ) : (
                  <span key={`gap-${index}`} className="size-10" aria-hidden="true" />
                ),
              )}
            </div>
          </div>
        </div>
      )}

      <div className="border-border flex flex-col gap-2 border-t pt-3">
        <div className="flex items-end justify-between gap-3">
          <label htmlFor={`bg-overlay-${type}`} className="text-sm font-medium">
            {t("bg.overlay")}
          </label>
          <span className="text-muted text-xs tabular-nums" data-testid="bg-overlay-value">
            {Math.round((overlay?.opacity ?? 0) * 100)}%
          </span>
        </div>
        <input
          id={`bg-overlay-${type}`}
          type="range"
          min={0}
          max={Math.round(OVERLAY_MAX * 100)}
          step={1}
          value={Math.round((overlay?.opacity ?? 0) * 100)}
          aria-label={t("bg.overlayOpacity")}
          onChange={(event) =>
            setOverlay(
              { color: overlay?.color ?? "#000000", opacity: Number(event.target.value) / 100 },
              `bg:${type}.overlay`,
            )
          }
          className="accent-primary-600 h-6 w-full cursor-pointer"
          data-testid="bg-overlay"
        />
        <p className="text-muted text-xs">{t("bg.overlayHint")}</p>
        {overlay && (
          <ColorField
            label={t("bg.overlayColor")}
            hexLabel={t("bg.overlayColorHex")}
            customLabel={t("colorCustom")}
            value={overlay.color}
            swatches={[
              { value: "#000000", label: t("swatchBlack") },
              { value: "#FFFFFF", label: t("swatchWhite") },
            ]}
            onChange={(color) =>
              setOverlay(
                { color: color.toUpperCase(), opacity: overlay.opacity },
                `bg:${type}.overlay-color`,
              )
            }
          />
        )}
      </div>

      <Button
        type="button"
        variant="ghost"
        disabled={!value}
        onClick={() => {
          setTab(null);
          setError(null);
          onReset();
        }}
        aria-label={t("bg.resetLabel")}
        data-testid="bg-reset"
      >
        <RotateCcw className="size-4" aria-hidden="true" />
        {t("bg.reset")}
      </Button>
    </section>
  );
}
