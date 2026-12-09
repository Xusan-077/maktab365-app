"use client";

import { useEffect, useState } from "react";
import { Gamepad2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/ui/EmptyState";
import { GAME_KEYS, type GameId } from "@/lib/games/config";
import { gameExitHref } from "@/lib/games/teacher";
import { Link, useRouter } from "@/lib/i18n/navigation";
import { gameResultPath } from "@/lib/utils/routes";
import { useGameHydrated, useGameStore } from "@/stores/game.store";
import { BoxGame } from "./BoxGame";
import { GameCountdown } from "./GameCountdown";
import { RopeGame } from "./RopeGame";
import { WheelGame } from "./WheelGame";

/** Omad charhi darhol natijaga; qolganlari o'z yakuniy oynasini ko'rsatadi ("Natijani ko'rish"). */
const RESULT_DELAY_MS: Record<GameId, number | null> = {
  "sirli-quti": null,
  "omad-charhi": 0,
  "arqon-tortish": null,
};

/**
 * O'yin ekrani: holat `useGameStore` da (modal sozlaydi, sessionStorage'dan tiklanadi). Har o'yin
 * o'z sahnasi bilan: `BoxGame`, `WheelGame`, `RopeGame`. O'yin tugasa natija sahifasiga.
 */
export function GamePlayView({ topicSlug, game }: { topicSlug: string; game: GameId }) {
  const t = useTranslations("games");
  const hydrated = useGameHydrated();
  const router = useRouter();
  const current = useGameStore((state) => state.game);
  const topic = useGameStore((state) => state.topic);
  const questionCount = useGameStore((state) => state.questions.length);
  const startedAt = useGameStore((state) => state.startedAt);
  const finishedAt = useGameStore((state) => state.finishedAt);

  const ready = hydrated && current === game && topic?.slug === topicSlug && questionCount > 0;
  const finished = ready && finishedAt !== null;

  useEffect(() => {
    const delay = RESULT_DELAY_MS[game];
    if (!finished || delay === null) return;
    const timer = setTimeout(() => router.replace(gameResultPath(topicSlug)), delay);
    return () => clearTimeout(timer);
  }, [finished, game, router, topicSlug]);

  if (!hydrated) return <div className="min-h-dvh" aria-busy />;
  if (!ready || !topic) return <GameNotReady topicSlug={topicSlug} />;

  const title = t(`list.${GAME_KEYS[game]}.name`);
  // Yangi o'yin (masalan, "Qayta o'ynash") — sahna holati (va 3-2-1 sanog'i) noldan.
  const key = startedAt ?? 0;
  return <GameStage key={key} game={game} title={title} startedAt={startedAt} />;
}

/** Yangi boshlangan o'yin: shu vaqt ichida ochilsa 3-2-1 sanog'i (yangilangan sahifada — yo'q). */
const FRESH_START_MS = 10_000;

function GameStage({
  game,
  title,
  startedAt,
}: {
  game: GameId;
  title: string;
  startedAt: number | null;
}) {
  const [counting, setCounting] = useState(
    () =>
      startedAt !== null &&
      useGameStore.getState().finishedAt === null &&
      Date.now() - startedAt < FRESH_START_MS,
  );

  if (counting) {
    return (
      <GameCountdown
        game={game}
        onDone={() => {
          // Arqon taymeri sanoq tugagan paytdan to'liq 3:00 bilan boshlanadi.
          useGameStore.getState().restartRopeClock();
          setCounting(false);
        }}
      />
    );
  }
  if (game === "sirli-quti") return <BoxGame />;
  if (game === "omad-charhi") return <WheelGame title={title} />;
  return <RopeGame />;
}

export function GameNotReady({ topicSlug }: { topicSlug?: string }) {
  const t = useTranslations("games.play");
  return (
    <div className="font-game flex min-h-dvh items-center justify-center p-4">
      <EmptyState
        icon={Gamepad2}
        className="w-full max-w-md rounded-[1.5rem]"
        action={
          <Link
            href={gameExitHref(topicSlug)}
            className="game-press bg-game-indigo inline-flex h-12 items-center rounded-[14px] px-6 font-bold text-white"
          >
            {t("toGames")}
          </Link>
        }
      >
        {t("notReady")}
      </EmptyState>
    </div>
  );
}
