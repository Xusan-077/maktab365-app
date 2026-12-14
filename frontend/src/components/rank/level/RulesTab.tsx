"use client";

import { Info } from "lucide-react";
import { useTranslations } from "next-intl";
import { XP_SOURCES, xpOf, type XpSource } from "@/lib/ranks/xp-rules";
import { cn } from "@/lib/utils/cn";

/** Har manba uchun yassi rang (gradientsiz). */
const TONES: Record<XpSource, string> = {
  easy: "bg-success-soft text-success-soft-foreground",
  medium: "bg-primary-soft text-primary-soft-foreground",
  hard: "bg-accent-soft text-accent-soft-foreground",
  retry: "bg-danger-soft text-danger-soft-foreground",
};

/** «XP qoidalari»: qaysi javobga qancha XP beriladi. */
export function RulesTab() {
  const t = useTranslations("level.rules");

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="xp-rules-title" className="flex flex-col gap-3">
        <h2 id="xp-rules-title" className="text-foreground text-lg font-semibold">
          {t("title")}
        </h2>
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {XP_SOURCES.map((source) => (
            <li
              key={source}
              className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-4"
            >
              <span
                className={cn(
                  "self-start rounded-xl px-3 py-1.5 text-lg font-bold tabular-nums",
                  TONES[source],
                )}
              >
                {t("points", { xp: xpOf(source) })}
              </span>
              <span className="flex flex-col">
                <span className="text-foreground font-semibold">{t(source)}</span>
                <span className="text-muted text-sm">{t(`${source}Note`)}</span>
              </span>
            </li>
          ))}
        </ul>
        <ul className="text-muted flex flex-col gap-1.5 text-sm">
          {(["once", "mistakes", "levelsRule"] as const).map((key) => (
            <li key={key} className="flex gap-2">
              <Info className="text-link mt-0.5 size-4 flex-none" aria-hidden />
              {t(key)}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
