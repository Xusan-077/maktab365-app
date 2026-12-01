"use client";

import { useTranslations } from "next-intl";
import { PLAYABLE_MIN, type TopicReadinessState } from "@/lib/admin/game-topics";
import { GAME_IDS, GAME_KEYS } from "@/lib/games/config";
import { cn } from "@/lib/utils/cn";
import { GameGlyph } from "@/components/games/GameIcon";

const FILL: Record<TopicReadinessState, string> = {
  playable: "bg-success",
  needs: "bg-primary-600",
  hidden: "bg-muted",
  unpublished: "bg-accent-500",
};

/**
 * O'yinga tayyorlik: 8 segment (o'ynash uchun kerakli faol savollar) va holat matni.
 * O'ynaladigan mavzuda uchala o'yin belgisi o'z rangida «yonadi».
 */
export function ReadinessMeter({
  state,
  filled,
  missing,
  className,
}: {
  state: TopicReadinessState;
  filled: number;
  missing: number;
  className?: string;
}) {
  const t = useTranslations("admin.games.readiness");
  const playable = state === "playable";
  const label =
    state === "needs"
      ? t("needs", { count: missing })
      : t(state === "playable" ? "playable" : state);

  return (
    <div className={cn("flex flex-col gap-1.5", className)} data-state={state}>
      <div className="flex items-center gap-2">
        <div
          role="img"
          aria-label={t("meter", { filled, total: PLAYABLE_MIN })}
          className="flex gap-[3px]"
        >
          {Array.from({ length: PLAYABLE_MIN }, (_, index) => (
            <span
              key={index}
              className={cn(
                "h-2 w-2.5 rounded-[3px] transition-colors duration-300 motion-reduce:transition-none",
                index < filled ? FILL[state] : "bg-subtle",
              )}
            />
          ))}
        </div>
        <span className="flex gap-1" aria-hidden>
          {GAME_IDS.map((game) => (
            <span
              key={game}
              data-game={GAME_KEYS[game]}
              className={cn(
                "flex size-5 items-center justify-center rounded-md transition-colors duration-300 motion-reduce:transition-none",
                playable ? "bg-[var(--game)] text-white" : "bg-subtle text-faint",
              )}
            >
              <GameGlyph game={game} size={12} strokeWidth={2.4} />
            </span>
          ))}
        </span>
      </div>
      <span
        className={cn(
          "text-sm font-medium",
          playable ? "text-success" : state === "needs" ? "text-foreground" : "text-muted",
        )}
      >
        {label}
      </span>
    </div>
  );
}
