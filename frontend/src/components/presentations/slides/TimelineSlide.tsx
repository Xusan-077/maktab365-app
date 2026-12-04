import { useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { TimelineSlideData } from "@/lib/presentations/types";
import { cn } from "@/lib/utils/cn";
import { RichText } from "../RichText";
import { DECK_BUTTON_GHOST, DECK_CARD, SlideHeading, SlideHint } from "../slide-parts";

/** Vaqt chizig'i: yillar tugmalari (gorizontal), tanlangan voqea kartasi, oldingi/keyingi. */
export function TimelineSlide({ slide }: { slide: TimelineSlideData }) {
  const t = useTranslations("deck.slides");
  const [active, setActive] = useState(0);
  const count = slide.events.length;
  const event = slide.events[active] ?? slide.events[0]!;

  return (
    <div className="flex flex-col gap-5">
      <SlideHeading text={slide.heading} />
      <SlideHint>{t("timelineHint")}</SlideHint>
      <div className="relative overflow-x-auto pb-2">
        <div
          aria-hidden
          className="absolute top-[1.375rem] right-4 left-4 h-1 rounded-full bg-(--deck-line)"
        />
        <ol className="relative flex min-w-max justify-between gap-3 px-1">
          {slide.events.map((item, index) => (
            <li key={index} className="flex min-w-20 flex-col items-center">
              <button
                type="button"
                aria-current={index === active ? "step" : undefined}
                onClick={() => setActive(index)}
                data-testid="timeline-event"
                className="group flex flex-col items-center gap-2"
              >
                <span
                  className={cn(
                    "size-7 rounded-full border-4 transition-[background-color,transform]",
                    index === active
                      ? "scale-125 border-(--deck-accent) bg-(--deck-accent)"
                      : index < active
                        ? "border-(--deck-accent) bg-(--deck-surface)"
                        : "border-(--deck-line) bg-(--deck-surface) group-hover:border-(--deck-accent)",
                  )}
                />
                <span
                  className={cn(
                    "deck-display text-sm font-extrabold tabular-nums",
                    index === active ? "text-(--deck-accent)" : "text-(--deck-muted)",
                  )}
                >
                  {item.year}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
      <article
        key={active}
        aria-live="polite"
        className={cn(DECK_CARD, "deck-enter flex flex-col gap-2 p-5")}
      >
        <p className="text-sm font-extrabold text-(--deck-accent) tabular-nums">{event.year}</p>
        <h3 className="deck-display text-2xl font-extrabold">
          <RichText text={event.title} />
        </h3>
        <p className="text-lg text-(--deck-muted)">
          <RichText text={event.text} />
        </p>
      </article>
      <div className="flex items-center gap-2">
        <button
          type="button"
          className={DECK_BUTTON_GHOST}
          disabled={active === 0}
          onClick={() => setActive((value) => Math.max(0, value - 1))}
          aria-label={t("prevEvent")}
        >
          <ChevronLeft className="size-4" aria-hidden />
        </button>
        <button
          type="button"
          className={DECK_BUTTON_GHOST}
          disabled={active >= count - 1}
          onClick={() => setActive((value) => Math.min(count - 1, value + 1))}
          aria-label={t("nextEvent")}
        >
          <ChevronRight className="size-4" aria-hidden />
        </button>
        <span className="text-sm text-(--deck-muted) tabular-nums">
          {t("eventOf", { n: active + 1, total: count })}
        </span>
      </div>
    </div>
  );
}
