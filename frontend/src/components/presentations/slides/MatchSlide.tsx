import { useState } from "react";
import { useTranslations } from "next-intl";
import { Check, PartyPopper, RotateCcw } from "lucide-react";
import { shuffledOrder, tryMatch, type MatchState } from "@/lib/presentations/match";
import type { MatchSlideData } from "@/lib/presentations/types";
import { cn } from "@/lib/utils/cn";
import { RichText } from "../RichText";
import { DECK_BUTTON_GHOST, SlideHeading, SlideHint } from "../slide-parts";

const EMPTY: MatchState = { matched: new Set(), selectedTerm: null };

/** Juftlash: chapdan atama, o'ngdan (aralash) ta'rif. To'g'ri juft qulflanadi, xato — silkinadi. */
export function MatchSlide({ slide }: { slide: MatchSlideData }) {
  const t = useTranslations("deck.match");
  const [round, setRound] = useState(0);
  const [state, setState] = useState<MatchState>(EMPTY);
  const [wrong, setWrong] = useState<number | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const order = shuffledOrder(slide.pairs.length, `${slide.id}:${round}`);
  const done = state.matched.size === slide.pairs.length;

  const pickDefinition = (definition: number) => {
    const { state: next, result } = tryMatch(state, definition);
    setState(next);
    if (result === "wrong") {
      setWrong(definition);
      setMistakes((value) => value + 1);
    } else {
      setWrong(null);
    }
  };

  const restart = () => {
    setState(EMPTY);
    setWrong(null);
    setMistakes(0);
    setRound((value) => value + 1);
  };

  const cell =
    "flex min-h-14 w-full items-center gap-2 rounded-xl border-2 px-3 py-2 text-left transition-colors";

  return (
    <div className="flex flex-col gap-4">
      <SlideHeading text={slide.heading} />
      <SlideHint>{t("hint")}</SlideHint>
      <div className="grid grid-cols-2 gap-3 sm:gap-6">
        <ul className="flex flex-col gap-2" aria-label={t("terms")}>
          {slide.pairs.map((pair, index) => {
            const matched = state.matched.has(index);
            const selected = state.selectedTerm === index;
            return (
              <li key={index}>
                <button
                  type="button"
                  disabled={matched}
                  aria-pressed={selected}
                  onClick={() => setState({ ...state, selectedTerm: selected ? null : index })}
                  data-testid="match-term"
                  className={cn(
                    cell,
                    "deck-display font-extrabold",
                    matched && "border-(--deck-good) bg-(--deck-good-soft)",
                    selected && "border-(--deck-accent) bg-(--deck-accent-soft)",
                    !matched &&
                      !selected &&
                      "border-(--deck-line) bg-(--deck-surface) hover:border-(--deck-accent)",
                  )}
                >
                  <span className="flex-1">
                    <RichText text={pair.term} />
                  </span>
                  {matched && (
                    <Check className="size-5 text-(--deck-good)" aria-label={t("matched")} />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
        <ul className="flex flex-col gap-2" aria-label={t("definitions")}>
          {order.map((pairIndex) => {
            const pair = slide.pairs[pairIndex]!;
            const matched = state.matched.has(pairIndex);
            return (
              <li key={pairIndex}>
                <button
                  type="button"
                  disabled={matched || state.selectedTerm === null}
                  onClick={() => pickDefinition(pairIndex)}
                  data-testid="match-definition"
                  className={cn(
                    cell,
                    "text-sm disabled:cursor-default",
                    matched && "border-(--deck-good) bg-(--deck-good-soft)",
                    wrong === pairIndex && "deck-shake border-(--deck-bad) bg-(--deck-bad-soft)",
                    !matched && wrong !== pairIndex && "border-(--deck-line) bg-(--deck-surface)",
                    !matched && state.selectedTerm !== null && "hover:border-(--deck-accent)",
                  )}
                >
                  <RichText text={pair.definition} />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <div aria-live="polite" className="flex min-h-11 flex-wrap items-center gap-3">
        {done ? (
          <>
            <p
              className="flex items-center gap-2 font-bold text-(--deck-good)"
              data-testid="match-done"
            >
              <PartyPopper className="size-5" aria-hidden />
              {t("done", { mistakes })}
            </p>
            <button type="button" className={DECK_BUTTON_GHOST} onClick={restart}>
              <RotateCcw className="size-4" aria-hidden />
              {t("retry")}
            </button>
          </>
        ) : (
          <p className="text-sm text-(--deck-muted) tabular-nums">
            {t("progress", { matched: state.matched.size, total: slide.pairs.length })}
          </p>
        )}
      </div>
    </div>
  );
}
