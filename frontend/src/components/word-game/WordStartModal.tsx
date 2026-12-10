"use client";

import { useEffect, useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { GameDialog } from "@/components/games/GameDialog";
import { Skeleton } from "@/components/ui/Skeleton";
import { useSound } from "@/hooks/useSound";
import { cn } from "@/lib/utils/cn";
import { wordGameQueries, type WordSet } from "@/lib/word-game/api";
import {
  WORD_LEVELS,
  WORD_ROUND_MODES,
  type WordLanguage,
  type WordLevel,
  type WordRoundMode,
} from "@/lib/word-game/logic";
import { iconButton } from "./setup-controls";
import { WordSetModal } from "./WordSetModal";
import { WordSetPicker } from "./WordSetPicker";

/** Tur tanlashdagi namuna: aralash harflar va bitta bo'sh katak. */
const EXAMPLES: Record<WordLanguage, Record<WordRoundMode, (string | null)[]>> = {
  // Kirillchaga o'xshamaydigan lotin harflari (FISH).
  en: {
    scramble: ["S", "F", "H", "I"],
    missing: ["F", null, "S", "H"],
    mixed: ["H", null, "F", "S"],
  },
  ru: {
    scramble: ["Н", "И", "К", "Г", "А"],
    missing: ["К", null, "И", "Г", "А"],
    mixed: ["Г", "К", null, "А", "И"],
  },
};

function TypeStep({
  language,
  onPick,
}: {
  language: WordLanguage;
  onPick: (mode: WordRoundMode) => void;
}) {
  const t = useTranslations("wordGame.setup");
  const { play } = useSound();
  return (
    <div className="grid min-h-0 gap-4 overflow-y-auto p-4 sm:grid-cols-3 sm:p-6">
      {WORD_ROUND_MODES.map((mode) => (
        <button
          key={mode}
          type="button"
          data-testid={`word-type-${mode}`}
          onClick={() => {
            play("tap");
            onPick(mode);
          }}
          className="bg-surface border-border focus-visible:ring-game-indigo/50 flex flex-col items-center gap-3 rounded-[22px] border-2 p-5 text-center hover:border-[var(--game)] focus-visible:ring-4 focus-visible:outline-none"
        >
          <span
            aria-hidden
            lang={language}
            className="bg-subtle flex w-full justify-center gap-2 rounded-[16px] py-5"
          >
            {EXAMPLES[language][mode].map((letter, index) => (
              <span
                key={index}
                className={cn(
                  "flex h-12 w-9 items-center justify-center rounded-[10px] border-2 text-2xl font-extrabold",
                  letter
                    ? "bg-surface border-border"
                    : "border-dashed border-[var(--game)] text-[var(--game)]",
                )}
              >
                {letter ?? "?"}
              </span>
            ))}
          </span>
          <span className="text-2xl font-extrabold">{t(`types.${mode}.name`)}</span>
          <span className="text-muted text-base">{t(`types.${mode}.description`)}</span>
        </button>
      ))}
    </div>
  );
}

function LevelStep({
  language,
  onPick,
}: {
  language: WordLanguage;
  onPick: (level: WordLevel) => void;
}) {
  const t = useTranslations("wordGame");
  const { play } = useSound();
  const summary = useQuery(wordGameQueries.summary());

  if (summary.isError) {
    return (
      <p role="alert" className="text-game-err-dark p-6 text-center text-lg font-bold">
        {t("sets.loadError")}
      </p>
    );
  }
  return (
    <div className="grid min-h-0 grid-cols-2 gap-3 overflow-y-auto p-4 sm:grid-cols-3 sm:p-6">
      {WORD_LEVELS.map((level) => {
        const row = summary.data?.find(
          (item) => item.language === language && item.level === level,
        );
        if (summary.isPending) return <Skeleton key={level} className="h-32 rounded-[22px]" />;
        return (
          <button
            key={level}
            type="button"
            disabled={!row?.total}
            data-testid={`word-level-${level}`}
            onClick={() => {
              play("tap");
              onPick(level);
            }}
            className="bg-surface border-border focus-visible:ring-game-indigo/50 flex flex-col items-center gap-1 rounded-[22px] border-2 p-4 focus-visible:ring-4 focus-visible:outline-none enabled:hover:border-[var(--game)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span className="text-4xl font-extrabold text-[var(--game)]">{level}</span>
            <span className="text-base font-extrabold">
              {t("setup.wordsCount", { count: row?.total ?? 0 })}
            </span>
            <span className="text-muted text-sm">
              {t("sets.setsCount", { count: row?.sets ?? 0 })}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** O'yinga kirish oynasi: 1) o'yin turi, 2) daraja, 3) to'plam(lar), 4) sozlamalar. */
export function WordStartModal({
  language,
  initialMode,
  initialLevel,
  onClose,
}: {
  language: WordLanguage;
  /** O'yindan qaytilganda: to'plamlar qadamidan ochiladi. */
  initialMode?: WordRoundMode;
  initialLevel?: WordLevel;
  onClose: () => void;
}) {
  const t = useTranslations("wordGame.setup");
  const tg = useTranslations("wordGame");
  const { play } = useSound();
  const titleId = useId();
  const [mode, setMode] = useState<WordRoundMode | null>(initialMode ?? null);
  const [level, setLevel] = useState<WordLevel | null>(initialLevel ?? null);
  const [sets, setSets] = useState<WordSet[] | null>(null);

  useEffect(() => play("open"), [play]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (mode && level && sets) {
    return (
      <WordSetModal
        language={language}
        level={level}
        sets={sets}
        mode={mode}
        onBack={() => setSets(null)}
        onClose={onClose}
      />
    );
  }

  const step = !mode ? 1 : !level ? 2 : 3;
  return (
    <GameDialog
      labelledBy={titleId}
      testId="word-settings-modal"
      className={cn(
        "flex max-h-[calc(100dvh-32px)] flex-col rounded-[24px] font-semibold",
        step === 3 ? "max-w-[900px]" : "max-w-[720px]",
      )}
    >
      <header className="border-border flex flex-none items-center gap-3 border-b px-4 py-3 sm:px-6">
        {step > 1 && (
          <button
            type="button"
            onClick={() => (step === 3 ? setLevel(null) : setMode(null))}
            aria-label={t("stepBack")}
            data-testid="word-step-back"
            className={iconButton}
          >
            <ArrowLeft className="size-5" strokeWidth={2.6} aria-hidden />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-muted text-sm font-bold">
            {t("step", { step })} · {tg(`languages.${language}`)}
            {mode && ` · ${t(`types.${mode}.name`)}`}
            {mode && level && ` · ${level}`}
          </p>
          <h2 id={titleId} className="text-2xl font-extrabold sm:text-3xl">
            {t(step === 1 ? "pickType" : step === 2 ? "pickLevel" : "pickSet")}
          </h2>
        </div>
        <button type="button" onClick={onClose} aria-label={t("close")} className={iconButton}>
          <X className="size-5" strokeWidth={2.6} aria-hidden />
        </button>
      </header>
      {!mode ? (
        <TypeStep language={language} onPick={setMode} />
      ) : !level ? (
        <LevelStep language={language} onPick={setLevel} />
      ) : (
        <div className="flex min-h-0 flex-col gap-4 overflow-y-auto p-4 sm:px-6">
          <WordSetPicker
            language={language}
            level={level}
            onPlay={setSets}
            className="lg:grid-cols-3"
          />
        </div>
      )}
    </GameDialog>
  );
}
