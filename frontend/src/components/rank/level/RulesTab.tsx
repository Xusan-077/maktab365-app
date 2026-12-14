"use client";

import { useState } from "react";
import { Info, Minus, Plus, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { RankBadge } from "@/components/rank/RankBadge";
import { CountUp, useRankName } from "@/components/rank/rank-ui";
import { Button } from "@/components/ui/Button";
import { rankOf } from "@/lib/ranks/ranks";
import { planXp, XP_SOURCES, xpOf, type XpPlan, type XpSource } from "@/lib/ranks/xp-rules";
import { cn } from "@/lib/utils/cn";

const MAX_COUNT = 999;
const START: XpPlan = { easy: 5, medium: 3, hard: 2, retry: 0 };
const EMPTY: XpPlan = { easy: 0, medium: 0, hard: 0, retry: 0 };

/** Har manba uchun yassi rang (gradientsiz). */
const TONES: Record<XpSource, string> = {
  easy: "bg-success-soft text-success-soft-foreground",
  medium: "bg-primary-soft text-primary-soft-foreground",
  hard: "bg-accent-soft text-accent-soft-foreground",
  retry: "bg-danger-soft text-danger-soft-foreground",
};

function Stepper({
  source,
  value,
  onChange,
}: {
  source: XpSource;
  value: number;
  onChange: (value: number) => void;
}) {
  const t = useTranslations("level.rules");
  const label = t(source);
  const set = (next: number) => onChange(Math.min(MAX_COUNT, Math.max(0, next)));
  return (
    <div className="border-border bg-surface flex items-center gap-3 rounded-2xl border p-3">
      <span
        className={cn(
          "flex h-9 min-w-14 flex-none items-center justify-center rounded-xl px-2 text-sm font-bold tabular-nums",
          TONES[source],
        )}
      >
        +{xpOf(source)}
      </span>
      <span className="text-foreground min-w-0 flex-1 truncate text-sm font-medium">{label}</span>
      <Button
        variant="secondary"
        size="icon-sm"
        onClick={() => set(value - 1)}
        disabled={value === 0}
        aria-label={t("less", { label })}
      >
        <Minus className="size-4" aria-hidden />
      </Button>
      <output
        aria-label={t("count", { label, count: value })}
        className="w-9 text-center font-semibold tabular-nums"
        data-testid={`calc-${source}`}
      >
        {value}
      </output>
      <Button
        variant="secondary"
        size="icon-sm"
        onClick={() => set(value + 1)}
        disabled={value === MAX_COUNT}
        aria-label={t("more", { label })}
      >
        <Plus className="size-4" aria-hidden />
      </Button>
    </div>
  );
}

/** «XP qoidalari»: qancha XP beriladi va interaktiv kalkulyator (qaysi unvonga yetasiz). */
export function RulesTab({ xp }: { xp: number }) {
  const t = useTranslations("level.rules");
  const rankName = useRankName();
  const [plan, setPlan] = useState<XpPlan>(START);
  const gained = planXp(plan);
  const now = rankOf(xp);
  const then = rankOf(xp + gained);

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

      <section
        aria-labelledby="xp-calc-title"
        className="border-border bg-subtle/60 flex flex-col gap-4 rounded-3xl border p-4 sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <h2 id="xp-calc-title" className="text-foreground text-lg font-semibold">
              {t("calcTitle")}
            </h2>
            <p className="text-muted text-sm">{t("calcLead")}</p>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setPlan(EMPTY)}>
            <RotateCcw className="size-4" aria-hidden />
            {t("reset")}
          </Button>
        </div>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {XP_SOURCES.map((source) => (
              <Stepper
                key={source}
                source={source}
                value={plan[source]}
                onChange={(value) => setPlan({ ...plan, [source]: value })}
              />
            ))}
          </div>
          <div
            data-tier={then.tier}
            aria-live="polite"
            className="rank-theme flex flex-col items-center gap-2 rounded-2xl border border-[var(--rt-line)] bg-[var(--rt-wash)] p-5 text-center"
          >
            <p className="text-3xl font-bold text-[var(--rt-ink)]" data-testid="calc-total">
              +<CountUp value={gained} /> XP
            </p>
            <RankBadge
              key={`${then.tier}-${then.division}`}
              tier={then.tier}
              division={then.division}
              size={112}
              animated
              assemble={then.level > now.level}
            />
            <p className="text-foreground text-sm font-medium" data-testid="calc-reach">
              {then.level > now.level
                ? t("reach", { name: rankName(then.tier, then.division), level: then.level })
                : t("same")}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
