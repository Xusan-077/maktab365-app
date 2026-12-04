"use client";

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils/cn";

/** Ball o'zgarishi: `id` har safar yangi (bir xil ball qayta qo'shilsa ham animatsiya). */
export interface ScoreGain {
  id: number;
  points: number;
}

let gainCounter = 0;
/** `ScoreGain.id` uchun (hodisa ishlovchilarida). */
export const nextGainId = () => ++gainCounter;

/**
 * Ball raqami: o'zgarganda sakraydi, yonidan "+15" (yashil) yoki "−1" (qizil) yuqoriga uchib
 * yo'qoladi. Ekran o'quvchisi uchun matn sahnada.
 */
export function ScoreNumber({
  score,
  gain,
  className,
}: {
  score: number;
  gain?: ScoreGain | null;
  className?: string;
}) {
  const t = useTranslations("games.play");
  const changed = gain && gain.points !== 0;
  return (
    <span aria-hidden className="relative inline-block">
      <span
        key={changed ? `score-${gain.id}` : "score"}
        className={cn(
          "inline-block font-extrabold tabular-nums",
          changed && "game-anim-bump",
          className,
          "leading-none",
        )}
        data-testid="team-score-value"
      >
        {score}
      </span>
      {changed && (
        <span
          key={`gain-${gain.id}`}
          className={cn(
            "game-anim-gain pointer-events-none absolute top-0 left-full ml-1.5 text-[26px] font-extrabold whitespace-nowrap",
            gain.points > 0 ? "text-game-ok-dark" : "text-game-err-dark",
          )}
        >
          {gain.points > 0
            ? t("points", { points: gain.points })
            : t("minusPoints", { points: -gain.points })}
        </span>
      )}
    </span>
  );
}
