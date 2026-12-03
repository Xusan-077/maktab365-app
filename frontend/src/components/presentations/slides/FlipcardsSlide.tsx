import { useState } from "react";
import { useTranslations } from "next-intl";
import { RotateCw } from "lucide-react";
import type { FlipcardsSlideData } from "@/lib/presentations/types";
import { cn } from "@/lib/utils/cn";
import { RichText } from "../RichText";
import { SlideHeading, SlideHint } from "../slide-parts";

/** Ag'dariladigan kartalar: old tomonda savol/atama, orqada javob. */
export function FlipcardsSlide({ slide }: { slide: FlipcardsSlideData }) {
  const t = useTranslations("deck.slides");
  const [flipped, setFlipped] = useState<ReadonlySet<number>>(() => new Set());
  const toggle = (index: number) =>
    setFlipped((previous) => {
      const next = new Set(previous);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });

  return (
    <div className="flex flex-col gap-5">
      <SlideHeading text={slide.heading} />
      <SlideHint>{t("flipHint")}</SlideHint>
      <ul
        className={cn(
          "grid gap-3",
          slide.cards.length <= 4 ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-4",
        )}
      >
        {slide.cards.map((card, index) => {
          const isFlipped = flipped.has(index);
          return (
            <li key={index} className="h-40">
              <button
                type="button"
                aria-pressed={isFlipped}
                onClick={() => toggle(index)}
                data-testid="flipcard"
                className="deck-flip block size-full text-left"
              >
                <span className="deck-flip-inner block">
                  <span
                    aria-hidden={isFlipped}
                    className="deck-flip-face flex flex-col justify-between rounded-2xl border-[1.5px] border-(--deck-line) bg-(--deck-surface) p-4"
                  >
                    <span className="deck-display text-lg font-extrabold">
                      <RichText text={card.front} />
                    </span>
                    <span className="flex items-center gap-1 text-xs font-bold text-(--deck-muted)">
                      <RotateCw className="size-3.5" aria-hidden />
                      {t("flip")}
                    </span>
                  </span>
                  <span
                    aria-hidden={!isFlipped}
                    className="deck-flip-face deck-flip-back flex items-center rounded-2xl bg-(--deck-accent) p-4 text-(--deck-on-accent)"
                  >
                    <span>
                      <RichText text={card.back} />
                    </span>
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
