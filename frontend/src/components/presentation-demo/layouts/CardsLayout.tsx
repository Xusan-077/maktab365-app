import type { CardsSlide } from "@/lib/presentation-demo/types";
import { cn } from "@/lib/utils/cn";
import { CARD, HEADING_FONT, RichText, SlideFrame, SlideHeading } from "../parts";

/** Kartalar soni → ustunlar: 2–3 bitta qatorda, 4 — 2×2, 5–6 — 3 ustun. */
const COLUMNS: Record<number, string> = {
  2: "grid-cols-2",
  3: "grid-cols-3",
  4: "grid-cols-2",
  5: "grid-cols-3",
  6: "grid-cols-3",
};

/** Sarlavha va matn kartalari to'ri. Faqat matn — animatsiya, vidjet yoki test yo'q. */
export function CardsLayout({ slide }: { slide: CardsSlide }) {
  const dense = slide.cards.length > 4;
  return (
    <SlideFrame className="gap-[40px]">
      <div className="flex flex-col gap-[16px]">
        <SlideHeading text={slide.heading} />
        {slide.intro ? (
          <p className="max-w-[1400px] text-[36px] leading-[1.35] font-semibold text-(--pd-on-bg)">
            <RichText text={slide.intro} />
          </p>
        ) : null}
      </div>
      <ul
        className={cn(
          "grid flex-1 content-center",
          COLUMNS[slide.cards.length] ?? "grid-cols-3",
          dense ? "gap-[28px]" : "gap-[36px]",
        )}
      >
        {slide.cards.map((card, index) => (
          <li
            key={index}
            className={cn(
              CARD,
              "relative flex flex-col overflow-hidden transition-colors hover:border-(--pd-pop)",
              dense ? "gap-[14px] px-[40px] py-[32px]" : "gap-[18px] px-[48px] py-[40px]",
            )}
          >
            <span
              aria-hidden
              className="absolute inset-x-0 top-0 h-[10px] bg-(--pd-accent) opacity-90"
            />
            <div className="flex items-center gap-[20px]">
              {card.tag ? (
                <span className="rounded-(--pd-radius-control) bg-(--pd-pop) px-[20px] py-[6px] text-[30px] font-extrabold text-(--pd-on-pop) tabular-nums">
                  <RichText text={card.tag} />
                </span>
              ) : (
                <span className="flex size-[56px] items-center justify-center rounded-full bg-(--pd-accent-soft) text-[28px] font-extrabold text-(--pd-accent) tabular-nums">
                  {index + 1}
                </span>
              )}
            </div>
            <p
              className={cn(
                HEADING_FONT,
                "leading-[1.15] font-extrabold text-(--pd-accent)",
                dense ? "text-[38px]" : "text-[44px]",
              )}
            >
              <RichText text={card.title} />
            </p>
            <p className={cn("leading-[1.4]", dense ? "text-[28px]" : "text-[32px]")}>
              <RichText text={card.text} />
            </p>
          </li>
        ))}
      </ul>
    </SlideFrame>
  );
}
