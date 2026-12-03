import type { RecapSlideData } from "@/lib/presentations/types";
import { cn } from "@/lib/utils/cn";
import { RichText } from "../RichText";
import { DECK_CARD, SlideHeading } from "../slide-parts";

const TONES = ["text-(--deck-ca)", "text-(--deck-cb)", "text-(--deck-cc)"];

export function RecapSlide({ slide }: { slide: RecapSlideData }) {
  return (
    <div className="flex flex-col gap-6">
      <SlideHeading text={slide.heading} />
      <ul className="grid gap-4 md:grid-cols-3">
        {slide.cards.map((card, index) => (
          <li
            key={index}
            className={cn(DECK_CARD, "deck-enter flex flex-col gap-2 p-5")}
            style={{ animationDelay: `${index * 110}ms` }}
          >
            <p
              className={cn(
                "deck-display text-[clamp(1.75rem,3.5vw,2.5rem)] leading-none font-extrabold break-words",
                TONES[index % TONES.length],
              )}
            >
              <RichText text={card.big} />
            </p>
            <p className="deck-display text-lg font-extrabold">
              <RichText text={card.title} />
            </p>
            <p className="text-(--deck-muted)">
              <RichText text={card.text} />
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
