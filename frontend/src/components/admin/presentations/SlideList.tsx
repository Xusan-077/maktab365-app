"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Copy, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { SLIDE_TYPES, isInteractive, slideTitle } from "@/lib/presentations/editor";
import { slideErrorCount, type GroupedErrors } from "@/lib/presentations/editor-errors";
import { plainText } from "@/lib/presentations/rich-text";
import type { Slide, SlideType } from "@/lib/presentations/types";
import { cn } from "@/lib/utils/cn";

export interface SlideListProps {
  slides: Slide[];
  selected: number;
  errors: GroupedErrors;
  onSelect: (index: number) => void;
  onAdd: (type: SlideType) => void;
  onMove: (from: number, to: number) => void;
  onDuplicate: (index: number) => void;
  onRemove: (index: number) => void;
}

/** Slaydlar ro'yxati: tanlash, tartib, nusxa, o'chirish, xato soni; pastda «Slayd qo'shish». */
export function SlideList({
  slides,
  selected,
  errors,
  onSelect,
  onAdd,
  onMove,
  onDuplicate,
  onRemove,
}: SlideListProps) {
  const t = useTranslations("deckEditor");
  const [adding, setAdding] = useState(false);
  const current = slides[selected];

  return (
    <nav aria-label={t("slides.listLabel")} className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-semibold">{t("slides.title")}</h2>
        <span className="text-muted text-xs tabular-nums">{slides.length}</span>
      </div>
      {slides.length === 0 ? (
        <p className="text-muted text-sm">{t("slides.empty")}</p>
      ) : (
        <ol className="flex flex-col gap-1" data-testid="slide-list">
          {slides.map((slide, index) => {
            const count = slideErrorCount(errors, index);
            const title = plainText(slideTitle(slide)).trim();
            return (
              <li key={`${slide.id}-${index}`}>
                <button
                  type="button"
                  aria-current={index === selected ? "true" : undefined}
                  onClick={() => onSelect(index)}
                  className={cn(
                    "flex min-h-11 w-full items-start gap-2 rounded-lg border px-2.5 py-2 text-left text-sm transition-colors",
                    index === selected
                      ? "border-primary-600 bg-primary-soft"
                      : "hover:bg-subtle border-transparent",
                    count > 0 && "border-danger",
                  )}
                >
                  <span className="text-muted w-5 shrink-0 pt-0.5 text-right text-xs tabular-nums">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {title || t("slides.untitled")}
                    </span>
                    <span className="text-muted block truncate text-xs">
                      {t(`types.${slide.type}`)}
                      {isInteractive(slide.type) && ` · ${t("slides.interactive")}`}
                    </span>
                  </span>
                  {count > 0 && (
                    <Badge variant="danger" data-testid="slide-error-count">
                      {t("slides.errors", { count })}
                    </Badge>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      )}

      {current && (
        <div
          className="flex flex-wrap gap-1"
          aria-label={t("slides.position", { n: selected + 1 })}
        >
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("slides.moveUp")}
            title={t("slides.moveUp")}
            disabled={selected === 0}
            onClick={() => onMove(selected, selected - 1)}
          >
            <ArrowUp className="size-4" aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("slides.moveDown")}
            title={t("slides.moveDown")}
            disabled={selected === slides.length - 1}
            onClick={() => onMove(selected, selected + 1)}
          >
            <ArrowDown className="size-4" aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("slides.duplicate")}
            title={t("slides.duplicate")}
            onClick={() => onDuplicate(selected)}
          >
            <Copy className="size-4" aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("slides.remove")}
            title={t("slides.remove")}
            onClick={() => onRemove(selected)}
          >
            <Trash2 className="size-4" aria-hidden />
          </Button>
        </div>
      )}

      <Button variant="secondary" onClick={() => setAdding(true)}>
        <Plus className="size-4" aria-hidden />
        {t("slides.add")}
      </Button>

      <Dialog open={adding} onOpenChange={setAdding} title={t("slides.addTitle")}>
        <ul className="grid gap-2 sm:grid-cols-2" data-testid="slide-type-picker">
          {SLIDE_TYPES.map((type) => (
            <li key={type}>
              <button
                type="button"
                onClick={() => {
                  onAdd(type);
                  setAdding(false);
                }}
                className="border-border hover:bg-subtle flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm font-medium"
              >
                {t(`types.${type}`)}
                {isInteractive(type) && <Badge variant="primary">{t("slides.interactive")}</Badge>}
              </button>
            </li>
          ))}
        </ul>
      </Dialog>
    </nav>
  );
}
