"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { useFormatter, useTranslations } from "next-intl";
import { ROMAN, type RankDivision, type RankTier } from "@/lib/ranks/ranks";
import { cn } from "@/lib/utils/cn";

const COUNT_MS = 900;

/** «Kumush II» kabi unvon nomi. */
export function useRankName() {
  const t = useTranslations("rank");
  return (tier: RankTier, division: RankDivision) => `${t(`tier.${tier}`)} ${ROMAN[division - 1]}`;
}

/** Raqam 0 dan (keyin — oldingi qiymatdan) sanab chiqadi; `prefers-reduced-motion` da darhol. */
export function CountUp({ value, className }: { value: number; className?: string }) {
  const format = useFormatter();
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(0);
  const from = useRef(0);

  useEffect(() => {
    if (reduced) return;
    const start = performance.now();
    const base = from.current;
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / COUNT_MS);
      const eased = 1 - (1 - progress) ** 3;
      const next = Math.round(base + (value - base) * eased);
      from.current = next;
      setShown(next);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reduced]);

  return (
    <span className={cn("tabular-nums", className)}>
      <span aria-hidden>{format.number(reduced ? value : shown)}</span>
      <span className="sr-only">{format.number(value)}</span>
    </span>
  );
}

/** Unvon rangidagi progress chizig'i (`.rank-theme` ichida). To'ldirish — faqat `transform`. */
export function TierBar({
  percent,
  label,
  className,
}: {
  percent: number;
  label: string;
  className?: string;
}) {
  const value = Math.min(100, Math.max(0, Math.round(percent)));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      className={cn(
        "h-3 w-full overflow-hidden rounded-full border border-[var(--rt-line)] bg-[var(--surface)]",
        className,
      )}
    >
      <div
        className="h-full w-full origin-left rounded-full bg-[var(--rt-fill)] transition-transform duration-700 ease-out motion-reduce:transition-none"
        style={{ transform: `scaleX(${value / 100})` }}
      />
    </div>
  );
}
