"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import { useTranslations } from "next-intl";
import type { GameTopic } from "@/lib/games/api";
import { GAME_IDS, GAME_KEYS, type GameId } from "@/lib/games/config";
import { primaryButton } from "./AnswerFeedback";
import { GameStartModal } from "./GameStartModal";

/**
 * O'yin mavzusi sahifasidagi o'yin tanlovi: har o'yin — nomi, jamoalar va qisqa tavsif; tugma
 * shu o'yin oldindan tanlangan holda `GameStartModal` ni ochadi.
 */
export function GameTopicPlay({ topic }: { topic: GameTopic }) {
  const t = useTranslations("games");
  const [game, setGame] = useState<GameId | null>(null);

  return (
    <>
      <ul className="grid gap-4 md:grid-cols-3">
        {GAME_IDS.map((id) => {
          const key = GAME_KEYS[id];
          const name = t(`list.${key}.name`);
          return (
            <li
              key={id}
              data-game={key}
              className="border-border bg-surface flex flex-col gap-3 rounded-[22px] border-2 p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xl font-extrabold">{name}</h3>
                <span className="rounded-full bg-[var(--game-soft)] px-2.5 py-1 text-xs font-extrabold text-[var(--game-ink)]">
                  {t(`list.${key}.tag`)}
                </span>
              </div>
              <p className="text-muted flex-1">{t(`list.${key}.description`)}</p>
              <button
                type="button"
                onClick={() => setGame(id)}
                aria-label={t("topicPage.playGame", { game: name })}
                data-testid={`topic-play-${id}`}
                className={primaryButton}
              >
                <Play className="size-4 fill-current" aria-hidden />
                {t("card.play")}
              </button>
            </li>
          );
        })}
      </ul>
      <GameStartModal
        key={game ?? "closed"}
        topic={game ? topic : null}
        initialGame={game}
        onClose={() => setGame(null)}
      />
    </>
  );
}
