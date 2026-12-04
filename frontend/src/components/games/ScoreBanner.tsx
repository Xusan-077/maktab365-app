"use client";

import { useTranslations } from "next-intl";
import { TEAM_COLORS } from "@/lib/games/config";
import { cn } from "@/lib/utils/cn";
import { useGameStore } from "@/stores/game.store";
import { ScoreNumber } from "./TeamScore";

/** Ball o'zgarishlari (bir nechta jamoaniki birdan — maxsus kartalarda). */
export interface Gains {
  id: number;
  list: { team: number; points: number }[];
}

/**
 * O'yin banneri (Sirli quti va Omad charhi — bir xil): o'rtada jamoalar va ballari (navbatdagisi
 * rangli), chapda navbat, o'ng tepada hisoblagich. Balandligi 110/130px — savol oynasi
 * (`GameDialog underBanner`) aynan shu banner ostidan ochiladi.
 */
export function ScoreBanner({
  gains,
  finished,
  hint,
  counter,
  counterTestId,
}: {
  gains: Gains | null;
  finished: boolean;
  /** Navbat ostidagi ko'rsatma («Qutini tanlang», «Charxni aylantiring»). */
  hint: string;
  /** O'ng tepadagi hisoblagich («Ochilgan: 3/16»). */
  counter: string;
  counterTestId: string;
}) {
  const t = useTranslations("games.play");
  const { scores, turn } = useGameStore();
  const active = scores[turn];

  return (
    <header className="bg-game-banner sticky top-0 z-10 flex h-[110px] flex-none items-center justify-center pt-[22px] min-[721px]:h-[130px] min-[721px]:pt-0">
      {active && !finished && (
        <div className="absolute top-[22px] left-6 hidden flex-col gap-1.5 min-[1101px]:flex">
          <b
            className="text-game-boot rounded-full bg-white/90 px-4 py-1.5 text-lg font-bold"
            data-testid="game-turn"
          >
            {t("turnLabel")} <span className="text-game-indigo">{active.name}</span>
          </b>
          <span className="text-muted pl-2 text-sm">{hint}</span>
        </div>
      )}
      <span
        className="text-game-boot absolute top-2 left-2 rounded-full bg-white/90 px-3 py-1 text-xs font-bold tabular-nums min-[721px]:top-[22px] min-[721px]:right-[172px] min-[721px]:left-auto min-[721px]:px-4 min-[721px]:py-1.5 min-[721px]:text-base"
        data-testid={counterTestId}
      >
        {counter}
      </span>
      <ul
        className={cn(
          "flex justify-center min-[721px]:gap-[clamp(40px,12vw,220px)]",
          scores.length === 3 ? "gap-2" : "gap-6",
        )}
        aria-label={t("scoresLabel")}
      >
        {scores.map((item, index) => {
          const current = index === turn && !finished;
          const gain = gains?.list.find((entry) => entry.team === index);
          return (
            <li
              key={index}
              data-team={TEAM_COLORS[index]}
              data-active={current || undefined}
              data-testid="team-score"
              className="flex min-w-0 flex-col items-center gap-1 min-[721px]:min-w-[180px]"
            >
              <span
                className={cn(
                  "rounded-[12px] px-2.5 py-0.5 text-center text-xl font-black transition-[background-color,color,transform] duration-300 min-[721px]:px-4 min-[721px]:text-[clamp(24px,3vw,38px)]",
                  scores.length === 3 && "max-[720px]:px-1.5 max-[720px]:text-[15px]",
                  "leading-[1.15]",
                  current && "scale-105 bg-[var(--team)] text-white",
                )}
              >
                {item.name}
              </span>
              <span className="sr-only" aria-live="polite">
                {t("score", { team: item.name, score: item.score })}
              </span>
              <ScoreNumber
                score={item.score}
                gain={gains && gain ? { id: gains.id, points: gain.points } : null}
                className="text-[32px] font-black min-[721px]:text-[44px]"
              />
            </li>
          );
        })}
      </ul>
    </header>
  );
}
