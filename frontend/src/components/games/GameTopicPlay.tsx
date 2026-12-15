"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import { useTranslations } from "next-intl";
import type { GameTopic } from "@/lib/games/api";
import { GAME_IDS, GAME_KEYS, type GameId } from "@/lib/games/config";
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
        {GAME_IDS.map((id, index) => {
          const key = GAME_KEYS[id];
          const name = t(`list.${key}.name`);
          return (
            <li
              key={id}
              data-game={key}
              className="group flex flex-col gap-4 rounded-[2rem] bg-(--game) p-3 text-white shadow-sm ring-1 ring-black/5 transition-shadow duration-300 hover:shadow-xl motion-reduce:transition-none"
            >
              <div className="relative flex h-44 items-center justify-center overflow-hidden rounded-3xl bg-(--game-soft) p-4">
                <span
                  aria-hidden
                  className="absolute inset-0 bg-[radial-gradient(circle,rgb(0_0_0/0.09)_1.5px,transparent_1.5px)] bg-[length:18px_18px] opacity-60"
                />
                <span
                  aria-hidden
                  className="absolute top-4 left-4 rounded-full bg-white/80 px-3 py-1 text-xs font-semibold tracking-wider text-(--game-ink) tabular-nums"
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="absolute top-4 right-4 rounded-full bg-white/80 px-3 py-1 text-xs font-semibold text-(--game-ink)">
                  {t(`list.${key}.tag`)}
                </span>
                {/* eslint-disable-next-line @next/next/no-img-element -- siqilgan WebP, bezak */}
                <img
                  src={`/games/covers/${id}.webp`}
                  alt=""
                  loading="lazy"
                  draggable={false}
                  className="relative size-full object-contain transition-transform duration-500 group-hover:-translate-y-1 group-hover:scale-105 motion-reduce:transition-none"
                />
              </div>
              <div className="flex flex-1 flex-col gap-1.5 px-3">
                <h3 className="text-xl font-semibold sm:text-2xl">{name}</h3>
                <p className="text-sm leading-relaxed text-white/90">
                  {t(`list.${key}.description`)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGame(id)}
                aria-label={t("topicPage.playGame", { game: name })}
                data-testid={`topic-play-${id}`}
                className="focus-visible:ring-ring/50 mx-1 mb-1 flex h-12 min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-white font-semibold text-(--game-ink) transition-transform duration-200 hover:scale-[1.02] focus-visible:ring-4 focus-visible:outline-none motion-reduce:transition-none"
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
