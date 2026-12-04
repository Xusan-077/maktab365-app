import type { BulletsSlideData } from "@/lib/presentations/types";
import { RichText } from "../RichText";
import { SlideHeading } from "../slide-parts";

export function BulletsSlide({ slide }: { slide: BulletsSlideData }) {
  return (
    <div className="flex flex-col gap-6">
      <SlideHeading text={slide.heading} />
      <ul className="flex flex-col gap-3 text-lg">
        {slide.items.map((item, index) => (
          <li
            key={index}
            className="deck-enter flex gap-3 rounded-xl border-l-4 border-(--deck-accent) bg-(--deck-surface) px-4 py-3"
            style={{ animationDelay: `${index * 80}ms` }}
          >
            <RichText text={item} />
          </li>
        ))}
      </ul>
    </div>
  );
}
