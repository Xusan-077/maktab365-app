import type { DefinitionSlide } from "@/lib/presentation-demo/types";
import { cn } from "@/lib/utils/cn";
import { CARD, HEADING_FONT, RichText, SlideFrame, SlideHeading } from "../parts";

export function DefinitionLayout({ slide }: { slide: DefinitionSlide }) {
  return (
    <SlideFrame className="gap-[56px]">
      <SlideHeading text={slide.heading} />
      <div className={cn(CARD, "flex max-w-[1500px] flex-col gap-[32px] p-[64px]")}>
        <p
          className={cn(
            HEADING_FONT,
            "text-[72px] leading-[1.1] font-extrabold text-(--pd-accent)",
          )}
        >
          <RichText text={slide.term} />
        </p>
        <p className="text-[44px] leading-[1.45]">
          <RichText text={slide.text} />
        </p>
        {slide.note ? (
          <p className="rounded-(--pd-radius-control) border-l-[10px] border-(--pd-pop) bg-(--pd-surface-2) px-[36px] py-[24px] text-[36px] leading-[1.4] text-(--pd-muted)">
            <RichText text={slide.note} />
          </p>
        ) : null}
      </div>
    </SlideFrame>
  );
}
