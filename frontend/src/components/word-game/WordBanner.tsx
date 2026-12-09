"use client";

import { useTranslations } from "next-intl";
import { ScoreNumber } from "@/components/games/TeamScore";
import { cn } from "@/lib/utils/cn";
import { WORD_TEAM_COLORS } from "@/lib/word-game/logic";
import { useWordGameStore } from "@/stores/word-game.store";

/** O'yin banneri (Sirli quti bilan bir xil ko'rinish), 1–4 jamoa uchun. */
export function WordBanner() {
  const t = useTranslations("wordGame.play");
  const tg = useTranslations("games.play");
  const teams = useWordGameStore((state) => state.teams);
  const index = useWordGameStore((state) => state.index);
  const total = useWordGameStore((state) => state.items.length);
  const finished = useWordGameStore((state) => state.finished);
  const turn = index % teams.length;
  const solo = teams.length === 1;
  const many = teams.length > 2;

  return (
    <header className="bg-game-banner sticky top-0 z-10 flex h-[120px] flex-none items-center justify-center pt-[26px] min-[721px]:h-[130px] min-[721px]:pt-0">
      {!finished && !solo && (
        <div className="absolute top-1/2 left-6 hidden max-w-[220px] -translate-y-1/2 min-[1101px]:block">
          <b
            className="text-game-boot block truncate rounded-full bg-white/90 px-4 py-1.5 text-lg font-bold"
            data-testid="word-turn"
          >
            {tg("turnLabel")} <span className="text-game-indigo">{teams[turn].name}</span>
          </b>
        </div>
      )}
      {!finished && (
        <span
          className="text-game-boot absolute top-2 left-2 rounded-full bg-white/90 px-3 py-1 text-sm font-bold tabular-nums min-[721px]:top-1/2 min-[721px]:right-[172px] min-[721px]:left-auto min-[721px]:-translate-y-1/2 min-[721px]:px-4 min-[721px]:py-1.5 min-[721px]:text-lg"
          data-testid="word-progress"
        >
          {t("progress", { current: index + 1, total })}
        </span>
      )}
      <ul
        className={cn(
          "flex max-w-full justify-center px-2",
          many ? "gap-2 min-[721px]:gap-8" : "gap-6 min-[721px]:gap-[clamp(40px,10vw,180px)]",
        )}
        aria-label={tg("scoresLabel")}
      >
        {teams.map((team, position) => {
          const current = position === turn && !finished;
          const name = solo ? t("score") : team.name;
          return (
            <li
              key={position}
              data-team={WORD_TEAM_COLORS[position]}
              data-active={current || undefined}
              data-testid="word-team"
              className="flex min-w-0 flex-col items-center gap-1"
            >
              <span
                className={cn(
                  "max-w-full truncate rounded-[12px] px-2.5 py-0.5 text-center leading-[1.15] font-black transition-[background-color,color,transform] duration-300 min-[721px]:px-4",
                  many
                    ? "text-[15px] min-[721px]:text-2xl"
                    : "text-xl min-[721px]:text-[clamp(24px,3vw,38px)]",
                  current && "scale-105 bg-[var(--team)] text-white",
                )}
              >
                {name}
              </span>
              <span className="sr-only" aria-live="polite">
                {tg("score", { team: name, score: team.score })}
              </span>
              <ScoreNumber
                score={team.score}
                className="text-[32px] font-black min-[721px]:text-[44px]"
              />
            </li>
          );
        })}
      </ul>
    </header>
  );
}
