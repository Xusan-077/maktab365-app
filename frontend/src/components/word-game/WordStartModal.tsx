"use client";

import { useEffect, useId, useState } from "react";
import { yupResolver } from "@hookform/resolvers/yup";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Loader2, Play, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { GameDialog } from "@/components/games/GameDialog";
import { useSound } from "@/hooks/useSound";
import { useRouter } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { WORD_GAME_PLAY_PATH } from "@/lib/utils/routes";
import { wordGameSetupSchema, type WordGameSetupValues } from "@/lib/validation/word-game";
import { getWordGameApi, wordGameQueries } from "@/lib/word-game/api";
import {
  WORD_COUNTS,
  WORD_LEVELS,
  WORD_MODES,
  WORD_TEAM_COLORS,
  WORD_TIMER,
  type WordLanguage,
  type WordLevel,
  type WordMode,
} from "@/lib/word-game/logic";
import { useWordGameStore } from "@/stores/word-game.store";
import { enterFullscreen, leaveFullscreen } from "./fullscreen";
import { Choice, iconButton, Panel, TeamsPanel } from "./setup-controls";

/** Tur tanlashdagi namuna: aralash harflar va bitta bo'sh katak. */
const EXAMPLES: Record<WordLanguage, Record<WordMode, (string | null)[]>> = {
  // Kirillchaga o'xshamaydigan lotin harflari (FISH).
  en: { scramble: ["S", "F", "H", "I"], missing: ["F", null, "S", "H"] },
  ru: { scramble: ["Н", "И", "К", "Г", "А"], missing: ["К", null, "И", "Г", "А"] },
};

function TypeStep({
  language,
  onPick,
}: {
  language: WordLanguage;
  onPick: (mode: WordMode) => void;
}) {
  const t = useTranslations("wordGame.setup");
  const { play } = useSound();
  return (
    <div className="grid min-h-0 gap-4 overflow-y-auto p-4 sm:grid-cols-2 sm:p-6">
      {WORD_MODES.map((mode) => (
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

/** O'yinga kirish oynasi: 1) o'yin turi, 2) daraja, so'zlar soni, taymer, jamoalar. */
export function WordStartModal({
  language,
  onClose,
}: {
  language: WordLanguage;
  onClose: () => void;
}) {
  const t = useTranslations("wordGame.setup");
  const tg = useTranslations("wordGame");
  const { play } = useSound();
  const titleId = useId();
  const [mode, setMode] = useState<WordMode | null>(null);

  useEffect(() => play("open"), [play]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <GameDialog
      labelledBy={titleId}
      testId="word-settings-modal"
      className="flex max-h-[calc(100dvh-32px)] max-w-[720px] flex-col rounded-[24px] font-semibold"
    >
      <header className="border-border flex flex-none items-center gap-3 border-b px-4 py-3 sm:px-6">
        {mode && (
          <button
            type="button"
            onClick={() => setMode(null)}
            aria-label={t("stepBack")}
            data-testid="word-step-back"
            className={iconButton}
          >
            <ArrowLeft className="size-5" strokeWidth={2.6} aria-hidden />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-muted text-sm font-bold">
            {t("step", { step: mode ? 2 : 1 })} · {tg(`languages.${language}`)}
            {mode && ` · ${t(`types.${mode}.name`)}`}
          </p>
          <h2 id={titleId} className="text-2xl font-extrabold sm:text-3xl">
            {t(mode ? "settingsTitle" : "pickType")}
          </h2>
        </div>
        <button type="button" onClick={onClose} aria-label={t("close")} className={iconButton}>
          <X className="size-5" strokeWidth={2.6} aria-hidden />
        </button>
      </header>
      {mode ? (
        <SettingsForm language={language} mode={mode} />
      ) : (
        <TypeStep language={language} onPick={setMode} />
      )}
    </GameDialog>
  );
}

function SettingsForm({ language, mode }: { language: WordLanguage; mode: WordMode }) {
  const t = useTranslations("wordGame.setup");
  const tg = useTranslations("wordGame");
  const router = useRouter();
  const saved = useWordGameStore((state) => state.settings);
  const start = useWordGameStore((state) => state.start);
  const summary = useQuery(wordGameQueries.summary());
  const [failure, setFailure] = useState<"start" | "empty" | null>(null);
  const defaults = WORD_TEAM_COLORS.map((color) => tg(`teamDefault.${color}`));

  const { register, handleSubmit, setValue, control, formState } = useForm<WordGameSetupValues>({
    resolver: yupResolver(wordGameSetupSchema) as unknown as Resolver<WordGameSetupValues>,
    defaultValues: {
      language,
      levels: saved?.levels ?? ["A1"],
      count: saved?.count ?? 10,
      teamCount: saved?.teamNames.length ?? 2,
      teamNames: defaults.map((name, index) => saved?.teamNames[index] ?? name),
    },
  });
  const values = useWatch({ control }) as WordGameSetupValues;
  const set = <K extends keyof WordGameSetupValues>(key: K, value: WordGameSetupValues[K]) => {
    setFailure(null);
    setValue(key, value as never, { shouldDirty: true, shouldValidate: formState.isSubmitted });
  };

  const countOf = (level: WordLevel) =>
    summary.data?.find((row) => row.language === language && row.level === level)?.total ?? 0;
  const available = values.levels.reduce((sum, level) => sum + countOf(level as WordLevel), 0);
  const toggleLevel = (level: WordLevel) =>
    set(
      "levels",
      values.levels.includes(level)
        ? values.levels.filter((item) => item !== level)
        : WORD_LEVELS.filter((item) => item === level || values.levels.includes(item)),
    );

  const submit = handleSubmit(async (form) => {
    setFailure(null);
    // Brauzer ruxsati uchun birinchi `await` dan oldin.
    enterFullscreen();
    try {
      const levels = form.levels as WordLevel[];
      const count = form.count as 10 | 20 | 30;
      const items = await getWordGameApi().round({
        language,
        levels,
        mode,
        count,
      });
      if (!items.length) {
        leaveFullscreen();
        return setFailure("empty");
      }
      start(
        {
          language,
          levels,
          mode,
          count,
          teamNames: Array.from(
            { length: form.teamCount },
            (_, index) => form.teamNames[index]?.trim() || defaults[index],
          ),
        },
        items,
      );
      router.push(WORD_GAME_PLAY_PATH);
    } catch {
      leaveFullscreen();
      setFailure("start");
    }
  });

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-col" data-testid="word-setup">
      <div className="flex min-h-0 flex-col gap-4 overflow-y-auto p-4 sm:px-6">
        <Panel legend={t("levels")}>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {WORD_LEVELS.map((level) => (
              <Choice
                key={level}
                testId={`word-level-${level}`}
                selected={values.levels.includes(level)}
                disabled={Boolean(summary.data) && countOf(level) === 0}
                onClick={() => toggleLevel(level)}
              >
                {level}
                {summary.data && (
                  <span className="text-xs font-bold opacity-70">
                    {t("wordsCount", { count: countOf(level) })}
                  </span>
                )}
              </Choice>
            ))}
          </div>
          {formState.errors.levels && (
            <p role="alert" className="text-game-err-dark text-sm">
              {t("errors.levelRequired")}
            </p>
          )}
        </Panel>

        <Panel legend={t("count")}>
          <div className="grid grid-cols-3 gap-2">
            {WORD_COUNTS.map((count) => (
              <Choice
                key={count}
                testId={`word-count-${count}`}
                selected={values.count === count}
                onClick={() => set("count", count)}
              >
                {count}
              </Choice>
            ))}
          </div>
        </Panel>

        <TeamsPanel
          count={values.teamCount}
          onCount={(count) => set("teamCount", count)}
          defaults={defaults}
          nameField={(index) => register(`teamNames.${index}`)}
        />
      </div>

      <div className="border-border flex flex-none flex-col items-center gap-2 border-t p-3 sm:px-6">
        {summary.data && available < values.count && available > 0 && (
          <p className="text-muted text-center text-sm">{t("fewWords", { count: available })}</p>
        )}
        {failure && (
          <p role="alert" className="text-game-err-dark text-center font-bold">
            {t(`errors.${failure}`)}
          </p>
        )}
        <p className="text-muted text-center text-sm">{t("timeRule", { seconds: WORD_TIMER })}</p>
        <button
          type="submit"
          disabled={formState.isSubmitting}
          data-testid="word-start"
          className="game-press focus-visible:ring-game-indigo/50 inline-flex h-14 w-full items-center justify-center gap-2.5 rounded-[16px] bg-[var(--game)] px-8 text-xl font-extrabold text-white [--press-deep:var(--game-deep)] focus-visible:ring-4 focus-visible:outline-none disabled:opacity-70"
        >
          {formState.isSubmitting ? (
            <Loader2 className="size-6 animate-spin" aria-hidden />
          ) : (
            <Play className="size-6" fill="currentColor" strokeWidth={0} aria-hidden />
          )}
          {t("start")}
        </button>
      </div>
    </form>
  );
}
