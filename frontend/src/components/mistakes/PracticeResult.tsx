"use client";

import type { ReactNode } from "react";
import { Check, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Confetti } from "@/components/games/Confetti";
import { CountUp } from "@/components/rank/rank-ui";
import { cn } from "@/lib/utils/cn";

/** Raund yakuni: natija halqasi, yig'ilgan XP va (hammasi to'g'ri bo'lsa) konfetti. */
export function PracticeResult({
  right,
  total,
  xp,
  remaining,
  items,
  actions,
}: {
  right: number;
  total: number;
  xp: number;
  remaining: number;
  /** Raunddagi savollar va har biriga javob natijasi. */
  items: { id: string; text: string; right: boolean }[];
  actions: ReactNode;
}) {
  const t = useTranslations("mistakes");
  const share = right / total;
  const verdict = share === 1 ? "resultPerfect" : share >= 0.6 ? "resultGood" : "resultTry";

  return (
    <section
      aria-live="polite"
      className="border-ds-line bg-ds-surface flex flex-col items-center gap-4 rounded-3xl border p-6 text-center motion-safe:animate-[ui-pop-in_0.3s_ease-out]"
    >
      {share === 1 && <Confetti />}
      <div className="relative size-36">
        <svg viewBox="0 0 36 36" className="size-full -rotate-90" aria-hidden>
          <circle cx="18" cy="18" r="16" fill="none" strokeWidth="3" className="stroke-ds-line" />
          <circle
            cx="18"
            cy="18"
            r="16"
            fill="none"
            strokeWidth="3"
            strokeLinecap="round"
            pathLength="100"
            strokeDasharray={`${share * 100} 100`}
            className="stroke-ds-ok motion-safe:animate-[ring-fill_0.9s_ease-out_both]"
          />
        </svg>
        <span className="text-ds-ink absolute inset-0 flex items-center justify-center text-3xl font-bold tabular-nums">
          {right}/{total}
        </span>
      </div>
      <h2 className="text-ds-ink text-2xl font-semibold">{t(verdict)}</h2>
      <p className="text-ds-ink" data-testid="mistakes-score">
        {t("score", { right, total })}
      </p>
      {xp > 0 && (
        <p className="bg-accent text-on-accent rounded-pill px-4 py-1.5 font-bold">
          +<CountUp value={xp} /> XP
        </p>
      )}
      <p className="text-ds-muted text-sm">{t("remaining", { count: remaining })}</p>
      <div className="flex flex-wrap justify-center gap-2">{actions}</div>
      <div className="border-ds-line w-full border-t pt-4 text-left">
        <h3 className="text-ds-ink mb-2 text-sm font-semibold">{t("recap")}</h3>
        <ul className="flex flex-col gap-2">
          {items.map((item) => {
            const Icon = item.right ? Check : X;
            return (
              <li key={item.id} className="flex items-start gap-3 text-sm">
                <span
                  className={cn(
                    "flex size-6 flex-none items-center justify-center rounded-full",
                    item.right
                      ? "bg-ds-ok-bg text-ds-ok-ink"
                      : "bg-danger-soft text-danger-soft-foreground",
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                  <span className="sr-only">{item.right ? t("recapRight") : t("recapWrong")}</span>
                </span>
                <span className="text-ds-ink min-w-0 pt-0.5">{item.text}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
