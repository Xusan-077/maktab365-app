import { useState } from "react";
import { useTranslations } from "next-intl";
import { Check, RotateCcw } from "lucide-react";
import type { StepsSlideData } from "@/lib/presentations/types";
import { cn } from "@/lib/utils/cn";
import { RichText } from "../RichText";
import { DECK_BUTTON_GHOST, DECK_BUTTON_PRIMARY, SlideHeading } from "../slide-parts";

/** Qadamlar birma-bir ochiladi («Keyingi qadam»); `final` qadam ajralib turadi. */
export function StepsSlide({ slide }: { slide: StepsSlideData }) {
  const t = useTranslations("deck.slides");
  const [shown, setShown] = useState(1);
  const total = slide.steps.length;
  return (
    <div className="flex flex-col gap-5">
      <SlideHeading text={slide.heading} />
      <ol className="flex flex-col gap-3">
        {slide.steps.slice(0, shown).map((step, index) => (
          <li
            key={index}
            className={cn(
              "deck-enter flex gap-4 rounded-2xl border p-4",
              step.final
                ? "border-(--deck-accent) bg-(--deck-accent-soft)"
                : "border-(--deck-line) bg-(--deck-surface)",
            )}
          >
            <span
              className={cn(
                "inline-flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-extrabold",
                step.final
                  ? "bg-(--deck-accent) text-(--deck-on-accent)"
                  : "bg-(--deck-accent-soft) text-(--deck-accent)",
              )}
            >
              {step.final ? <Check className="size-5" aria-hidden /> : index + 1}
            </span>
            <div className="flex flex-col gap-1">
              <p className="deck-display text-lg font-extrabold">
                <RichText text={step.title} />
              </p>
              <p className="text-(--deck-muted)">
                <RichText text={step.body} />
              </p>
            </div>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-3">
        {shown < total ? (
          <button
            type="button"
            className={DECK_BUTTON_PRIMARY}
            onClick={() => setShown((value) => Math.min(total, value + 1))}
          >
            {t("nextStep")}
          </button>
        ) : (
          <button type="button" className={DECK_BUTTON_GHOST} onClick={() => setShown(1)}>
            <RotateCcw className="size-4" aria-hidden />
            {t("restart")}
          </button>
        )}
        <p className="text-sm text-(--deck-muted) tabular-nums" aria-live="polite">
          {t("stepOf", { n: shown, total })}
        </p>
      </div>
    </div>
  );
}
