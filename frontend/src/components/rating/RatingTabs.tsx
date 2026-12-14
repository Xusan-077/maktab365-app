"use client";

import type { KeyboardEvent } from "react";
import { Globe2, School, Swords } from "lucide-react";
import { useTranslations } from "next-intl";
import { RATING_TABS, type RatingTab } from "@/lib/rating/tabs";
import { cn } from "@/lib/utils/cn";

const ICONS = { global: Globe2, school: School, contest: Swords } as const;

const KEYS: Record<string, (index: number) => number> = {
  ArrowRight: (i) => (i + 1) % RATING_TABS.length,
  ArrowLeft: (i) => (i - 1 + RATING_TABS.length) % RATING_TABS.length,
  Home: () => 0,
  End: () => RATING_TABS.length - 1,
};

/** Reyting bo'limlari: uchta katta karta — nima ko'rsatilishi yozib qo'yilgan. */
export function RatingTabs({
  value,
  onChange,
  idBase,
}: {
  value: RatingTab;
  onChange: (tab: RatingTab) => void;
  idBase: string;
}) {
  const t = useTranslations("rating");

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const move = KEYS[event.key];
    if (!move) return;
    event.preventDefault();
    const next = RATING_TABS[move(RATING_TABS.indexOf(value))]!;
    onChange(next);
    document.getElementById(`${idBase}-tab-${next}`)?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label={t("tabsLabel")}
      onKeyDown={onKeyDown}
      className="grid grid-cols-3 gap-2 sm:gap-3"
    >
      {RATING_TABS.map((id) => {
        const Icon = ICONS[id];
        const selected = id === value;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            id={`${idBase}-tab-${id}`}
            aria-selected={selected}
            aria-controls={`${idBase}-panel`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(id)}
            data-testid={`rating-tab-${id}`}
            className={cn(
              "flex min-w-0 cursor-pointer flex-col items-center gap-2 rounded-2xl border p-3 text-center transition-[transform,background-color,border-color,box-shadow] active:scale-[0.98] sm:flex-row sm:gap-3 sm:p-4 sm:text-left",
              selected
                ? "border-primary-600 bg-primary-600 text-white shadow-lg"
                : "border-border bg-surface text-foreground hover:border-primary-300 hover:-translate-y-0.5 hover:shadow-md",
            )}
          >
            <span
              className={cn(
                "flex size-10 flex-none items-center justify-center rounded-xl",
                selected ? "bg-white/20" : "bg-primary-soft text-link",
              )}
            >
              <Icon className="size-5" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-bold sm:text-base">{t(`tabs.${id}`)}</span>
              <span
                className={cn("hidden text-xs sm:block", selected ? "text-white/80" : "text-muted")}
              >
                {t(`tabHints.${id}`)}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
