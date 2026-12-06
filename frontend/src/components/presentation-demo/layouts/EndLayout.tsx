import { Check } from "lucide-react";
import type { EndSlide } from "@/lib/presentation-demo/types";
import { cn } from "@/lib/utils/cn";
import { CARD, HEADING_FONT, RichText, SlideFrame } from "../parts";

export function EndLayout({ slide }: { slide: EndSlide }) {
  return (
    <SlideFrame className="justify-center gap-[44px]">
      <h2
        className={`${HEADING_FONT} text-[96px] leading-[1.05] font-extrabold tracking-[-0.02em] text-(--pd-on-bg)`}
      >
        <RichText text={slide.title} />
      </h2>
      <ul className={cn(CARD, "flex max-w-[1180px] flex-col gap-[24px] px-[56px] py-[44px]")}>
        {slide.summary.map((item, index) => (
          <li key={index} className="flex items-start gap-[28px] text-[36px] leading-[1.4]">
            <span className="mt-[4px] flex size-[52px] shrink-0 items-center justify-center rounded-full bg-(--pd-good-soft) text-(--pd-good)">
              <Check className="size-[32px]" strokeWidth={3} aria-hidden />
            </span>
            <span>
              <RichText text={item} />
            </span>
          </li>
        ))}
      </ul>
      {slide.next ? (
        <p className="self-start rounded-(--pd-radius-control) bg-(--pd-pop) px-[40px] py-[20px] text-[34px] font-bold text-(--pd-on-pop)">
          <RichText text={slide.next} />
        </p>
      ) : null}
    </SlideFrame>
  );
}
