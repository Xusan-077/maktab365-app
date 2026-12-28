"use client";

import { useEffect, useId, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { ArrowLeft, Eye, Play, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useForm, useWatch } from "react-hook-form";
import { GameDialog } from "@/components/games/GameDialog";
import { useSound } from "@/hooks/useSound";
import { trackEvent } from "@/lib/analytics/ga";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { useRouter } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { WORD_GAME_PLAY_PATH } from "@/lib/utils/routes";
import { getWordGameApi, wordGameQueries, type WordSet } from "@/lib/word-game/api";
import {
  WORD_ROUND_MODES,
  WORD_TEAM_COLORS,
  WORD_TIMER,
  WORD_TIMER_OPTIONS,
  type WordLanguage,
  type WordLevel,
  type WordRoundMode,
} from "@/lib/word-game/logic";
import { useWordGameStore } from "@/stores/word-game.store";
import { enterFullscreen, leaveFullscreen } from "./fullscreen";
import { Choice, iconButton, Panel, TeamsPanel } from "./setup-controls";
import { Spinner } from "@/components/ui/Spinner";

interface Values {
  mode: WordRoundMode;
  timer: number;
  teamCount: number;
  teamNames: string[];
  translation: boolean;
}

/** To'plam(lar) o'yini oynasi: sozlamalar va o'yindan oldin so'zlar jadvali. */
export function WordSetModal({
  language,
  level,
  sets,
  mode: fixedMode,
  onBack,
  onClose,
}: {
  language: WordLanguage;
  level: WordLevel;
  sets: WordSet[];
  /** Oldingi qadamda tanlangan tur: berilsa «Rejim» so'ralmaydi. */
  mode?: WordRoundMode;
  /** Oldingi qadamga qaytish (berilmasa tugma yo'q). */
  onBack?: () => void;
  onClose: () => void;
}) {
  const t = useTranslations("wordGame.sets");
  const tg = useTranslations("wordGame");
  const { play } = useSound();
  const router = useRouter();
  const titleId = useId();
  const saved = useWordGameStore((state) => state.settings);
  const start = useWordGameStore((state) => state.start);
  const [preview, setPreview] = useState(false);
  const [failure, setFailure] = useState<"start" | "empty" | null>(null);
  const defaults = WORD_TEAM_COLORS.map((color) => tg(`teamDefault.${color}`));

  const { register, handleSubmit, setValue, control, formState } = useForm<Values>({
    defaultValues: {
      mode: fixedMode ?? saved?.mode ?? "scramble",
      timer: saved?.timer ?? WORD_TIMER,
      teamCount: saved?.teamNames.length ?? 2,
      teamNames: defaults.map((name, index) => saved?.teamNames[index] ?? name),
      translation: saved?.translation ?? false,
    },
  });
  const values = useWatch({ control }) as Values;

  useEffect(() => play("open"), [play]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const numbers = sets.map((item) => item.number);
  const name =
    numbers.length > 1 ? t("names", { numbers: numbers.join(", ") }) : t("name", { n: numbers[0] });
  const ranges = sets.map((item) => `${item.start}–${item.end}`).join(", ");
  const title = [`${name} (${ranges})`, level, tg(`languages.${language}`)].join(" · ");

  const submit = handleSubmit(async (form) => {
    setFailure(null);
    // Brauzer ruxsati uchun birinchi `await` dan oldin.
    enterFullscreen();
    try {
      const settings = {
        language,
        levels: [level],
        mode: form.mode,
        // To'plam o'yinida ishlatilmaydi; tasodifiy o'yin sozlamasi saqlanib qoladi.
        count: saved?.count ?? (10 as const),
        sets: numbers,
        timer: form.timer,
        translation: form.translation,
        teamNames: Array.from(
          { length: form.teamCount },
          (_, index) => form.teamNames[index]?.trim() || defaults[index],
        ),
      };
      const items = await getWordGameApi().round(settings);
      if (!items.length) {
        leaveFullscreen();
        return setFailure("empty");
      }
      start(settings, items);
      trackEvent("game_start");
      router.push(WORD_GAME_PLAY_PATH);
    } catch {
      leaveFullscreen();
      setFailure("start");
    }
  });

  return (
    <GameDialog
      labelledBy={titleId}
      testId="word-set-modal"
      className={cn(
        "flex max-h-[calc(100dvh-32px)] flex-col rounded-[24px] font-semibold",
        preview ? "max-w-[1100px]" : "max-w-[720px]",
      )}
    >
      <header className="border-border flex flex-none items-center gap-3 border-b px-4 py-3 sm:px-6">
        {(preview || onBack) && (
          <button
            type="button"
            onClick={() => (preview ? setPreview(false) : onBack?.())}
            data-testid="word-step-back"
            aria-label={tg("setup.stepBack")}
            className={iconButton}
          >
            <ArrowLeft className="size-5" strokeWidth={2.6} aria-hidden />
          </button>
        )}
        <h2 id={titleId} className="min-w-0 flex-1 text-xl font-extrabold sm:text-2xl">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={tg("setup.close")}
          className={iconButton}
        >
          <X className="size-5" strokeWidth={2.6} aria-hidden />
        </button>
      </header>

      {preview ? (
        <WordTable language={language} level={level} numbers={numbers} />
      ) : (
        <form onSubmit={submit} noValidate className="flex min-h-0 flex-col">
          <div className="flex min-h-0 flex-col gap-4 overflow-y-auto p-4 sm:px-6">
            {!fixedMode && (
              <Panel legend={t("mode")}>
                <div className="grid grid-cols-3 gap-2">
                  {WORD_ROUND_MODES.map((mode) => (
                    <Choice
                      key={mode}
                      testId={`word-mode-${mode}`}
                      selected={values.mode === mode}
                      onClick={() => setValue("mode", mode)}
                    >
                      {t(`modes.${mode}`)}
                    </Choice>
                  ))}
                </div>
              </Panel>
            )}
            <Panel legend={t("timer")}>
              <div className="grid grid-cols-4 gap-2">
                {WORD_TIMER_OPTIONS.map((seconds) => (
                  <Choice
                    key={seconds}
                    testId={`word-seconds-${seconds}`}
                    selected={values.timer === seconds}
                    onClick={() => setValue("timer", seconds)}
                  >
                    {seconds ? t("seconds", { seconds }) : t("noTimer")}
                  </Choice>
                ))}
              </div>
            </Panel>
            <TeamsPanel
              count={values.teamCount}
              onCount={(count) => setValue("teamCount", count)}
              defaults={defaults}
              nameField={(index) => register(`teamNames.${index}`)}
            />
            <Panel legend={t("help")}>
              <div className="grid grid-cols-2 gap-2">
                {[false, true].map((on) => (
                  <Choice
                    key={String(on)}
                    testId={`word-help-${on ? "on" : "off"}`}
                    selected={values.translation === on}
                    onClick={() => setValue("translation", on)}
                  >
                    {t(on ? "helpOn" : "helpOff")}
                  </Choice>
                ))}
              </div>
            </Panel>
          </div>
          <div className="border-border flex flex-none flex-col items-center gap-2 border-t p-3 sm:px-6">
            {failure && (
              <p role="alert" className="text-game-err-dark text-center font-bold">
                {tg(`setup.errors.${failure}`)}
              </p>
            )}
            <div className="flex w-full flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => {
                  play("tap");
                  setPreview(true);
                }}
                data-testid="word-preview"
                className="game-press border-border bg-surface focus-visible:ring-game-indigo/50 inline-flex h-14 items-center justify-center gap-2.5 rounded-[16px] border-2 px-6 text-lg font-extrabold [--press-deep:var(--color-border)] focus-visible:ring-4 focus-visible:outline-none"
              >
                <Eye className="size-6" aria-hidden />
                {t("preview")}
              </button>
              <button
                type="submit"
                disabled={formState.isSubmitting}
                data-testid="word-start"
                className="game-press focus-visible:ring-game-indigo/50 inline-flex h-14 flex-1 items-center justify-center gap-2.5 rounded-[16px] bg-[var(--game)] px-8 text-xl font-extrabold text-white [--press-deep:var(--game-deep)] focus-visible:ring-4 focus-visible:outline-none disabled:opacity-70"
              >
                {formState.isSubmitting ? (
                  <Spinner className="size-6" />
                ) : (
                  <Play className="size-6" fill="currentColor" strokeWidth={0} aria-hidden />
                )}
                {t("start")}
              </button>
            </div>
          </div>
        </form>
      )}
    </GameDialog>
  );
}

/** O'qituvchi o'yindan oldin sinfga ko'rsatadigan jadval — proyektor uchun yirik shrift. */
function WordTable({
  language,
  level,
  numbers,
}: {
  language: WordLanguage;
  level: WordLevel;
  numbers: number[];
}) {
  const t = useTranslations("wordGame.sets");
  const locale = useLocale() as Locale;
  const queries = useQueries({
    queries: numbers.map((number) => wordGameQueries.set(language, level, number)),
  });

  if (queries.some((query) => query.isError)) {
    return (
      <p role="alert" className="text-game-err-dark p-6 text-center text-lg">
        {t("loadError")}
      </p>
    );
  }
  if (queries.some((query) => query.isPending)) {
    return (
      <div className="flex justify-center p-10" aria-busy>
        <Spinner className="size-10 text-[var(--game)]" />
      </div>
    );
  }

  return (
    <div className="min-h-0 overflow-y-auto px-4 pb-4 sm:px-6" data-testid="word-table">
      <table className="w-full text-left text-2xl sm:text-4xl">
        <thead className="bg-surface text-muted sticky top-0 text-base">
          <tr>
            <th className="py-2 pr-3">№</th>
            <th className="py-2 pr-3">{t("word")}</th>
            <th className="py-2">{t("translation")}</th>
          </tr>
        </thead>
        <tbody className="divide-border divide-y">
          {queries.flatMap((query) =>
            query.data!.words.map((row, index) => (
              <tr key={row.id}>
                <td className="text-muted py-2.5 pr-3 text-lg tabular-nums">
                  {query.data!.start + index}
                </td>
                <td className="py-2.5 pr-3 font-extrabold break-words" lang={language}>
                  {row.word}
                </td>
                <td className="py-2.5 break-words">
                  {getLocalized({ uz: row.translation }, locale)}
                </td>
              </tr>
            )),
          )}
        </tbody>
      </table>
    </div>
  );
}
