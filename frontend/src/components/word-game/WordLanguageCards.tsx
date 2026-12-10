"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useSound } from "@/hooks/useSound";
import {
  WORD_LANGUAGES,
  WORD_LEVELS,
  WORD_ROUND_MODES,
  type WordLanguage,
  type WordLevel,
  type WordRoundMode,
} from "@/lib/word-game/logic";
import { useWordGameHydrated } from "@/stores/word-game.store";
import { WordStartModal } from "./WordStartModal";

const CARDS: readonly WordLanguage[] = ["ru", "en"];

interface Opened {
  language: WordLanguage;
  mode?: WordRoundMode;
  level?: WordLevel;
}

/** Ikki til kartasi; «O'ynash» tur → daraja → to'plam oynasini ochadi. `?til=en|ru` — shu tilning
 * oynasi ochiq holda; `&daraja=a1&tur=…` — to'plamlar qadamida (o'yindan qaytish). */
export function WordLanguageCards() {
  const t = useTranslations("wordGame");
  const { play } = useSound();
  // Saqlangan sozlama tiklangach modal shu qiymatlar bilan ochiladi.
  const hydrated = useWordGameHydrated();
  const params = useSearchParams();
  const [opened, setOpened] = useState<Opened | null>(() => {
    const language = WORD_LANGUAGES.find((item) => item === params.get("til"));
    if (!language) return null;
    return {
      language,
      mode: WORD_ROUND_MODES.find((item) => item === params.get("tur")),
      level: WORD_LEVELS.find((item) => item.toLowerCase() === params.get("daraja")),
    };
  });

  return (
    <div data-game="words" className="grid gap-4 sm:grid-cols-2">
      {CARDS.map((item) => (
        <article
          key={item}
          data-testid={`word-card-${item}`}
          className="border-border bg-surface flex flex-wrap items-center gap-4 rounded-[22px] border-2 p-4 sm:p-5"
        >
          <span
            aria-hidden
            className="flex size-16 shrink-0 items-center justify-center rounded-[18px] bg-[var(--game)] text-xl font-extrabold text-white uppercase"
          >
            {item}
          </span>
          <div className="min-w-0 flex-1 basis-40">
            <h3 className="text-2xl font-extrabold">{t(`languages.${item}`)}</h3>
            <p className="text-muted text-[15px]">{t(`cards.${item}`)}</p>
          </div>
          <button
            type="button"
            disabled={!hydrated}
            data-testid={`word-play-${item}`}
            onClick={() => {
              play("tap");
              setOpened({ language: item });
            }}
            className="game-press focus-visible:ring-game-indigo/50 inline-flex h-12 items-center gap-2 rounded-[14px] bg-[var(--game)] px-6 text-base font-extrabold text-white [--press-deep:var(--game-deep)] focus-visible:ring-4 focus-visible:outline-none"
          >
            <Play className="size-4" fill="currentColor" strokeWidth={0} aria-hidden />
            {t("play.start")}
          </button>
        </article>
      ))}
      {hydrated && opened && (
        <WordStartModal
          language={opened.language}
          initialMode={opened.mode}
          initialLevel={opened.level}
          onClose={() => setOpened(null)}
        />
      )}
    </div>
  );
}
