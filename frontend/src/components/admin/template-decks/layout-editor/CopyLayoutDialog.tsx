"use client";

import { useMemo, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Select } from "@/components/ui/Select";
import {
  backgroundTypes,
  hasSavedBackground,
  imageBackgroundTypes,
  type SlideBackgrounds,
} from "@/lib/presentations/slide-renderer/background";
import {
  customizedTypes,
  hasSavedLayout,
  type SlideLayouts,
} from "@/lib/presentations/slide-renderer/layout";
import type { PptxTemplate } from "@/lib/template-decks/types";
import { Checkbox } from "../../Checkbox";

/** Maketi yoki foni sozlangan turlar (maket tartibida, so'ng faqat fon sozlanganlar). */
function customizedTypesOf(source: PptxTemplate | undefined): string[] {
  if (!source) return [];
  const layouts = customizedTypes(source.slide_layouts);
  const extra = backgroundTypes(source.slide_backgrounds).filter((type) => !layouts.includes(type));
  return [...layouts, ...extra];
}

/**
 * «Boshqa shablondan nusxalash»: manba shablon va uning sozlangan turlari tanlanadi; joriy
 * qoralamada bor turlar ustiga yozilishi ogohlantiriladi. Tasdiqdan keyin qoralamaga qo'llanadi
 * (Ctrl+Z bilan qaytariladi, «Saqlash» bosilguncha serverga yozilmaydi).
 */
export function CopyLayoutDialog({
  open,
  onOpenChange,
  sources,
  draft,
  draftBackgrounds,
  onApply,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Joriy shablondan boshqa dizayn shablonlari. */
  sources: PptxTemplate[];
  draft: SlideLayouts;
  draftBackgrounds?: SlideBackgrounds;
  onApply: (
    source: { layouts: SlideLayouts; backgrounds: SlideBackgrounds },
    types: string[],
  ) => void;
}) {
  const t = useTranslations("slideRenderer.layout.copy");
  const [sourceId, setSourceId] = useState("");
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set());

  const source = sources.find((item) => item.id === sourceId);
  const available = useMemo(() => customizedTypesOf(source), [source]);
  const chosen = available.filter((type) => !skipped.has(type));
  const overwritten = chosen.filter(
    (type) => hasSavedLayout(type, draft) || hasSavedBackground(type, draftBackgrounds),
  );
  // O'z rasm fon bo'lsa: rasm nusxalanmaydi, havola ko'chadi (ikkala shablon bitta faylga qaraydi).
  const withImages = imageBackgroundTypes(source?.slide_backgrounds, chosen);

  const close = () => {
    setSourceId("");
    setSkipped(new Set());
    onOpenChange(false);
  };
  const toggle = (type: string) =>
    setSkipped((prev) => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : close())}
      title={t("title")}
      description={t("lead")}
      className="sm:max-w-xl"
    >
      <div className="flex flex-col gap-4" data-testid="copy-layout">
        <Select
          label={t("source")}
          placeholder={t("sourcePlaceholder")}
          options={sources.map((item) => ({
            value: item.id,
            label: `${item.name} — ${t("count", { count: customizedTypesOf(item).length })}`,
          }))}
          value={sourceId}
          onChange={(value) => {
            setSourceId(value);
            setSkipped(new Set());
          }}
          searchable={false}
          data-testid="copy-source"
        />
        {source && available.length === 0 && (
          <p className="text-muted text-sm" data-testid="copy-empty">
            {t("empty")}
          </p>
        )}
        {available.length > 0 && (
          <fieldset className="flex flex-col gap-2">
            <legend className="flex w-full items-center justify-between text-sm font-semibold">
              {t("types")}
              <button
                type="button"
                className="text-link text-sm font-semibold"
                onClick={() => setSkipped(chosen.length ? new Set(available) : new Set())}
                data-testid="copy-toggle-all"
              >
                {chosen.length ? t("clear") : t("selectAll")}
              </button>
            </legend>
            <ul className="grid max-h-56 grid-cols-2 gap-1 overflow-y-auto">
              {available.map((type) => (
                <li key={type}>
                  <label className="hover:bg-subtle flex min-h-10 cursor-pointer items-center gap-2 rounded-lg px-2">
                    <Checkbox
                      aria-label={type}
                      checked={!skipped.has(type)}
                      onChange={() => toggle(type)}
                      data-testid={`copy-type-${type}`}
                    />
                    <span className="truncate font-mono text-xs font-semibold">{type}</span>
                    {(hasSavedLayout(type, draft) ||
                      hasSavedBackground(type, draftBackgrounds)) && (
                      <span className="text-danger ml-auto text-xs">{t("exists")}</span>
                    )}
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
        )}
        {overwritten.length > 0 && (
          <p
            role="alert"
            className="bg-accent-soft text-accent-soft-foreground flex gap-2 rounded-lg p-3 text-sm"
            data-testid="copy-warning"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {t("overwrite", { count: overwritten.length, types: overwritten.join(", ") })}
          </p>
        )}
        {withImages.length > 0 && (
          <p
            role="alert"
            className="bg-accent-soft text-accent-soft-foreground flex gap-2 rounded-lg p-3 text-sm"
            data-testid="copy-image-warning"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {t("imageWarning", { types: withImages.join(", ") })}
          </p>
        )}
        <p className="text-muted text-xs">
          {t("note")} {t("bgNote")}
        </p>
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" onClick={close}>
            {t("cancel")}
          </Button>
          <Button
            type="button"
            disabled={!source || chosen.length === 0}
            onClick={() => {
              if (!source) return;
              onApply(
                { layouts: source.slide_layouts, backgrounds: source.slide_backgrounds ?? {} },
                chosen,
              );
              close();
            }}
            data-testid="copy-confirm"
          >
            {t("confirm", { count: chosen.length })}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
