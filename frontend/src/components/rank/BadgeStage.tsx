"use client";

import { useState, type PointerEvent } from "react";
import { useTranslations } from "next-intl";
import type { RankDivision, RankTier } from "@/lib/ranks/ranks";
import { cn } from "@/lib/utils/cn";
import { RankBadge } from "./RankBadge";

const TILT_DEG = 16;

function tilt(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== "mouse") return;
  const box = event.currentTarget.getBoundingClientRect();
  const x = (event.clientX - box.left) / box.width - 0.5;
  const y = (event.clientY - box.top) / box.height - 0.5;
  event.currentTarget.style.setProperty("--tilt-x", `${-y * TILT_DEG}deg`);
  event.currentTarget.style.setProperty("--tilt-y", `${x * TILT_DEG}deg`);
}

function level(event: PointerEvent<HTMLElement>) {
  event.currentTarget.style.removeProperty("--tilt-x");
  event.currentTarget.style.removeProperty("--tilt-y");
}

/**
 * Katta nishon uchun sahna: unvonning to'q rangi, sichqonchaga qarab egiladi,
 * bosilsa nishon qaytadan yig'iladi. `.rank-theme[data-tier]` ichida ishlatiladi.
 */
export function BadgeStage({
  tier,
  division,
  size,
  className,
}: {
  tier: RankTier;
  division: RankDivision;
  size: number;
  className?: string;
}) {
  const t = useTranslations("rank");
  const [round, setRound] = useState(0);
  return (
    <button
      type="button"
      onClick={() => setRound(round + 1)}
      onPointerMove={tilt}
      onPointerLeave={level}
      aria-label={t("replay")}
      className={cn("rank-stage flex items-center justify-center rounded-3xl p-6", className)}
    >
      <span className="rank-tilt">
        <RankBadge
          key={`${tier}-${division}-${round}`}
          tier={tier}
          division={division}
          size={size}
          animated
          assemble
        />
      </span>
    </button>
  );
}
