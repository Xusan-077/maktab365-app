"use client";

import type { CSSProperties, ReactNode } from "react";
import type { GameId } from "@/lib/games/config";
import { wheelGradient } from "@/lib/games/wheel";
import { cn } from "@/lib/utils/cn";

const MINI_WHEEL_SECTORS = 8;

/** Kichik charx sektorlari o'yindagi charx tokenlaridan. */
const wheelStyle = {
  background: wheelGradient(MINI_WHEEL_SECTORS),
  "--sector-1": "var(--color-game-sector-1)",
  "--sector-2": "var(--color-game-sector-2)",
  "--sector-3": "var(--color-game-sector-3)",
  "--sector-4": "var(--color-game-sector-4)",
} as CSSProperties;

/** Sirli quti: hover/fokusda qopqoq ko'tariladi va ichidan «?» chiqadi. */
function BoxScene({ active }: { active: boolean }) {
  return (
    <span className="relative block h-[66px] w-[72px]">
      <span
        className={cn(
          "text-game-gold absolute inset-x-0 top-5 text-center text-[34px] leading-none font-extrabold opacity-0 transition-[transform,opacity] duration-300",
          "group-hover:-translate-y-9 group-hover:opacity-100 group-focus-visible:-translate-y-9 group-focus-visible:opacity-100",
          active && "-translate-y-9 opacity-100",
        )}
      >
        ?
      </span>
      <span className="absolute inset-x-1 bottom-0 h-11 rounded-b-[12px] bg-[var(--game)]">
        <span className="bg-game-gold absolute inset-y-0 left-1/2 w-2.5 -translate-x-1/2" />
      </span>
      <span
        className={cn(
          "absolute top-[14px] left-0 h-[14px] w-full origin-bottom-left rounded-[6px] bg-[var(--game-deep)] transition-transform duration-300 ease-[cubic-bezier(0.2,0.9,0.3,1.3)]",
          "group-hover:-translate-x-3 group-hover:-translate-y-2 group-hover:-rotate-[32deg] group-focus-visible:-translate-x-3 group-focus-visible:-translate-y-2 group-focus-visible:-rotate-[32deg]",
          active && "-translate-x-3 -translate-y-2 -rotate-[32deg]",
        )}
      >
        <span className="bg-game-gold absolute inset-y-0 left-1/2 w-2.5 -translate-x-1/2" />
      </span>
    </span>
  );
}

/** Omad charhi: hover/fokusda burilib to'xtaydi; tanlanganda sekin aylanib turadi. */
function WheelScene({ active }: { active: boolean }) {
  return (
    <span className="relative block size-[76px]">
      <span className="border-t-game-boot absolute -top-1.5 left-1/2 z-[1] -translate-x-1/2 border-x-[7px] border-t-[12px] border-x-transparent" />
      <span
        className={cn(
          "border-surface block size-full rounded-full border-4 shadow-[0_4px_0_var(--game-deep)]",
          active
            ? "games-spin-slow"
            : "transition-transform duration-[1400ms] ease-[cubic-bezier(0.15,0.8,0.25,1)] group-hover:rotate-[300deg] group-focus-visible:rotate-[300deg]",
        )}
        style={wheelStyle}
      >
        <span className="bg-surface absolute top-1/2 left-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full" />
      </span>
    </span>
  );
}

/** Arqon tortish: ikki jamoa va o'rtadagi bayroq; hover/fokusda arqon bir tomonga tortiladi. */
function RopeScene({ active }: { active: boolean }) {
  return (
    <span className="relative flex h-[66px] w-[132px] items-center">
      <span
        className={cn(
          "relative flex w-full items-center transition-transform duration-500 ease-[cubic-bezier(0.2,0.9,0.3,1.3)]",
          "group-hover:-translate-x-3 group-focus-visible:-translate-x-3",
          active && "games-tug-x",
        )}
      >
        <span className="bg-team-blue z-[1] size-7 flex-none rounded-[9px] shadow-[0_3px_0_var(--color-team-blue-deep)]" />
        <span className="bg-game-cord h-[7px] flex-1 rounded-full" />
        <span className="bg-team-red z-[1] size-7 flex-none rounded-[9px] shadow-[0_3px_0_var(--color-team-red-deep)]" />
        <span className="bg-game-flag absolute top-1/2 left-1/2 h-6 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full" />
      </span>
    </span>
  );
}

const SCENES: Record<GameId, (props: { active: boolean }) => ReactNode> = {
  "sirli-quti": BoxScene,
  "omad-charhi": WheelScene,
  "arqon-tortish": RopeScene,
};

/**
 * O'yinning jonli mini-sahnasi (`/games` tanlovi va «Qaysi o'yinni o'ynaymiz?» modali).
 * Ota element `group` bo'lishi kerak: hover/fokusda sahna jonlanadi, `active` da doim jonli.
 * Rang ota `data-game` dan.
 */
export function GameScene({ game, active }: { game: GameId; active: boolean }) {
  const Scene = SCENES[game];
  return <Scene active={active} />;
}
