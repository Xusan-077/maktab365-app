"use client";

import { useState } from "react";
import { Check, ChevronDown, Crosshair, Lock } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import { useTranslations } from "next-intl";
import { RankBadge } from "@/components/rank/RankBadge";
import { useRankName } from "@/components/rank/rank-ui";
import { Button } from "@/components/ui/Button";
import { AnimatePresence, m } from "@/components/ui/motion";
import { levelState, rankOf, TIER_RANGES, xpForLevel, type Rank } from "@/lib/ranks/ranks";
import { cn } from "@/lib/utils/cn";

const nodeId = (level: number) => `level-node-${level}`;

function LevelNode({
  item,
  xp,
  open,
  onToggle,
}: {
  item: Rank;
  xp: number;
  open: boolean;
  onToggle: () => void;
}) {
  const t = useTranslations("level.levels");
  const rankName = useRankName();
  const state = levelState(item.level, xp);
  const need = xpForLevel(item.level);

  return (
    <li id={nodeId(item.level)} className="relative scroll-mt-24 pl-14">
      <span
        aria-hidden
        className={cn(
          "absolute top-3 left-0 flex size-10 items-center justify-center rounded-full border-2 text-sm font-bold tabular-nums",
          state === "done" && "border-[var(--rt-fill)] bg-[var(--rt-fill)] text-white",
          state === "current" &&
            "rank-pulse border-[var(--rt-fill)] bg-[var(--surface)] text-[var(--rt-ink)]",
          state === "locked" && "border-border bg-subtle text-muted",
        )}
      >
        {state === "done" ? <Check className="size-5" /> : item.level}
      </span>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-current={state === "current" ? "step" : undefined}
        data-state={state}
        className={cn(
          "flex min-h-16 w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-colors",
          state === "current"
            ? "border-[var(--rt-fill)] bg-[var(--rt-wash)]"
            : "border-border bg-surface hover:bg-subtle",
        )}
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-foreground font-semibold">{t("level", { level: item.level })}</span>
          <span className="text-muted text-sm">{rankName(item.tier, item.division)}</span>
        </span>
        <span
          className={cn(
            "flex-none text-right text-sm font-medium tabular-nums",
            state === "current" ? "text-[var(--rt-ink)]" : "text-muted",
          )}
        >
          {state === "done" && t("done")}
          {state === "current" && t("current")}
          {state === "locked" && (
            <span className="inline-flex items-center gap-1">
              <Lock className="size-3.5" aria-hidden />
              {t("locked", { xp: need - xp })}
            </span>
          )}
        </span>
        <ChevronDown
          className={cn("text-muted size-4 flex-none transition-transform", open && "rotate-180")}
          aria-hidden
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <m.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="mt-2 flex items-center gap-4 rounded-2xl border border-dashed border-[var(--rt-line)] p-4"
          >
            <RankBadge tier={item.tier} division={item.division} size={84} animated />
            <dl className="flex flex-col gap-1 text-sm">
              <div className="flex gap-2">
                <dt className="text-muted">XP</dt>
                <dd className="text-foreground font-semibold tabular-nums">
                  {t("need", { xp: need })}
                </dd>
              </div>
              <div>
                <dd className="font-semibold text-[var(--rt-ink)]">
                  {rankName(item.tier, item.division)}
                </dd>
              </div>
            </dl>
          </m.div>
        )}
      </AnimatePresence>
    </li>
  );
}

/** «Darajalar»: 33 darajaning yo'li — unvonlar bo'yicha guruhlangan, har biri ochiladi. */
export function LevelsTab({ xp }: { xp: number }) {
  const t = useTranslations("level.levels");
  const tr = useTranslations("rank");
  const reduced = useReducedMotion();
  const current = rankOf(xp).level;
  const [open, setOpen] = useState<number | null>(current);

  const jump = () => {
    setOpen(current);
    document
      .getElementById(nodeId(current))
      ?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="pointer-events-none sticky top-20 z-20 flex justify-end">
        <Button
          variant="secondary"
          onClick={jump}
          data-testid="level-jump"
          className="pointer-events-auto shadow-sm"
        >
          <Crosshair className="size-4" aria-hidden />
          {t("jump")}
        </Button>
      </div>
      {TIER_RANGES.map((range) => {
        const first = range.levels[0]!.level;
        const last = range.levels.at(-1)!.level;
        const reached = first <= current;
        return (
          <section
            key={range.tier}
            data-tier={range.tier}
            aria-labelledby={`tier-${range.tier}`}
            className="rank-theme flex flex-col gap-3"
          >
            <header className="flex items-center gap-3">
              <RankBadge tier={range.tier} division={1} size={44} locked={!reached} />
              <div className="flex min-w-0 flex-col">
                <h3 id={`tier-${range.tier}`} className="font-semibold text-[var(--rt-ink)]">
                  {tr(`tier.${range.tier}`)}
                </h3>
                <p className="text-muted text-xs">{t("range", { from: first, to: last })}</p>
              </div>
            </header>
            <ol className="relative flex flex-col gap-2 before:absolute before:top-4 before:bottom-4 before:left-5 before:w-0.5 before:bg-[var(--rt-line)]">
              {range.levels.map((item) => (
                <LevelNode
                  key={item.level}
                  item={item}
                  xp={xp}
                  open={open === item.level}
                  onToggle={() => setOpen(open === item.level ? null : item.level)}
                />
              ))}
            </ol>
          </section>
        );
      })}
    </div>
  );
}
