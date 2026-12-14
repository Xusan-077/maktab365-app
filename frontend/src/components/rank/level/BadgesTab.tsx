"use client";

import { useState } from "react";
import { Check, Lock, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { RankBadge } from "@/components/rank/RankBadge";
import { useRankName } from "@/components/rank/rank-ui";
import { AnimatePresence, m } from "@/components/ui/motion";
import {
  rankOf,
  ROMAN,
  TIER_RANGES,
  tierRange,
  xpForLevel,
  type RankDivision,
  type RankTier,
} from "@/lib/ranks/ranks";
import { cn } from "@/lib/utils/cn";

const DIVISIONS: RankDivision[] = [1, 2, 3];

/** «Unvonlar»: 11 unvon galereyasi; tanlangani katta, bosqichi (I–III) almashtiriladi. */
export function BadgesTab({ xp }: { xp: number }) {
  const t = useTranslations("level.badges");
  const tr = useTranslations("rank");
  const rankName = useRankName();
  const rank = rankOf(xp);
  const [tier, setTier] = useState<RankTier>(rank.tier);
  const [division, setDivision] = useState<RankDivision>(rank.division);
  const range = tierRange(tier);
  const picked = range.levels[division - 1]!;
  const need = xpForLevel(picked.level);
  const state =
    picked.level === rank.level ? "current" : picked.level < rank.level ? "unlocked" : "locked";

  const pickTier = (next: RankTier) => {
    setTier(next);
    setDivision(next === rank.tier ? rank.division : 1);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <section
        data-tier={tier}
        aria-live="polite"
        className="rank-theme relative flex flex-col items-center gap-4 overflow-hidden rounded-3xl border border-[var(--rt-line)] bg-[var(--rt-wash)] p-6 text-center lg:sticky lg:top-20 lg:self-start"
      >
        <span
          aria-hidden
          className="absolute -right-20 -bottom-24 size-64 rounded-full bg-[var(--r2)] opacity-20"
        />
        <AnimatePresence mode="wait" initial={false}>
          <m.div
            key={`${tier}-${division}`}
            initial={{ opacity: 0, scale: 0.85, rotate: -6 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ type: "spring", stiffness: 260, damping: 20 }}
            className="relative"
          >
            <RankBadge tier={tier} division={division} size={188} animated assemble />
          </m.div>
        </AnimatePresence>
        <div className="relative flex flex-col gap-1">
          <h2 className="text-2xl font-semibold text-[var(--rt-ink)]" data-testid="badge-name">
            {rankName(tier, division)}
          </h2>
          <p className="text-muted text-sm tabular-nums">
            {range.toXp === null
              ? t("rangeOpen", { from: range.fromXp })
              : t("range", { from: range.fromXp, to: range.toXp })}
            {" · "}
            {t("levels", { from: range.levels[0]!.level, to: range.levels.at(-1)!.level })}
          </p>
        </div>

        <div
          role="radiogroup"
          aria-label={t("division")}
          className="border-border bg-surface relative flex gap-1 rounded-2xl border p-1"
        >
          {DIVISIONS.map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={division === value}
              onClick={() => setDivision(value)}
              className={cn(
                "min-h-10 min-w-14 rounded-xl px-3 text-sm font-bold transition-colors",
                division === value
                  ? "bg-[var(--rt-fill)] text-white"
                  : "text-muted hover:text-foreground",
              )}
            >
              {ROMAN[value - 1]}
            </button>
          ))}
        </div>

        <p
          data-testid="badge-state"
          className={cn(
            "relative inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold",
            state === "locked"
              ? "border-border bg-surface text-muted"
              : "border-[var(--rt-line)] bg-[var(--surface)] text-[var(--rt-ink)]",
          )}
        >
          {state === "current" && <Sparkles className="size-4" aria-hidden />}
          {state === "unlocked" && <Check className="size-4" aria-hidden />}
          {state === "locked" && <Lock className="size-4" aria-hidden />}
          {state === "current" && t("current")}
          {state === "unlocked" && t("unlocked")}
          {state === "locked" && t("locked", { xp: need - xp })}
        </p>
      </section>

      <section aria-label={t("pick")} className="flex flex-col gap-3">
        <h2 className="text-muted text-sm font-medium">{t("pick")}</h2>
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {TIER_RANGES.map((item) => {
            const reached = item.levels[0]!.level <= rank.level;
            const selected = item.tier === tier;
            return (
              <li key={item.tier}>
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => pickTier(item.tier)}
                  data-tier={item.tier}
                  data-testid={`badge-${item.tier}`}
                  className={cn(
                    "rank-theme flex w-full flex-col items-center gap-1.5 rounded-2xl border p-3 transition-[transform,border-color] duration-200 hover:-translate-y-0.5",
                    selected
                      ? "border-[var(--rt-fill)] bg-[var(--rt-wash)]"
                      : "border-border bg-surface",
                  )}
                >
                  <RankBadge tier={item.tier} division={1} size={56} locked={!reached} />
                  <span
                    className={cn(
                      "text-xs font-semibold",
                      reached ? "text-[var(--rt-ink)]" : "text-muted",
                    )}
                  >
                    {tr(`tier.${item.tier}`)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
