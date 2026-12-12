"use client";

import { Footprints } from "lucide-react";
import { useTranslations } from "next-intl";

/** Sarlavha ostida yopishib turadigan panel: progress va joriy mavzuga qaytish. */
export function MapHud({
  done,
  total,
  onContinue,
}: {
  done: number;
  total: number;
  onContinue: (() => void) | null;
}) {
  const t = useTranslations("bookMap");
  return (
    <div className="sticky top-22 z-30 px-3 sm:top-24">
      <div className="map-glass mx-auto flex max-w-2xl items-center gap-3 rounded-2xl py-2 pr-2 pl-4">
        <div
          role="progressbar"
          aria-label={t("progress")}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={done}
          className="bg-subtle h-3 flex-1 overflow-hidden rounded-full"
        >
          <div
            className="bg-success h-full w-full origin-left rounded-full transition-transform duration-500 motion-reduce:transition-none"
            style={{ transform: `scaleX(${total ? done / total : 0})` }}
          />
        </div>
        <span className="text-sm font-extrabold tabular-nums" data-testid="map-progress">
          {t("count", { done, total })}
        </span>
        {onContinue && (
          <button
            type="button"
            onClick={onContinue}
            className="bg-primary-600 hover:bg-primary-700 focus-visible:ring-primary-500/60 inline-flex h-11 flex-none cursor-pointer items-center gap-2 rounded-xl px-3.5 text-sm font-extrabold text-white transition-colors focus-visible:ring-4 focus-visible:outline-none sm:px-4"
          >
            <Footprints className="size-4" aria-hidden />
            <span className="max-sm:sr-only">{t("continue")}</span>
          </button>
        )}
      </div>
    </div>
  );
}
