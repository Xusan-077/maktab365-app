"use client";

import { useTranslations } from "next-intl";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { rankOf } from "@/lib/ranks/ranks";

/** Joriy daraja ichidagi XP chizig'i. */
export function XpLine({ xp }: { xp: number }) {
  const t = useTranslations("rank");
  const rank = rankOf(xp);
  return (
    <div className="flex w-full flex-col gap-1.5">
      <ProgressBar value={rank.percent} max={100} label={t("progress")} />
      <p className="text-ds-muted text-sm tabular-nums">
        {rank.nextXp === null ? t("max", { xp }) : t("toNext", { xp, next: rank.nextXp })}
      </p>
    </div>
  );
}
