import type { TitleSlide } from "@/lib/presentation-demo/types";
import { HEADING_FONT, RichText, SlideFrame } from "../parts";

export function TitleLayout({ slide }: { slide: TitleSlide }) {
  return (
    <SlideFrame className="justify-center">
      <div className="flex max-w-[1180px] flex-col gap-[36px]">
        {slide.kicker ? (
          <p className="self-start rounded-(--pd-radius-control) bg-(--pd-pop) px-[32px] py-[12px] text-[36px] font-bold text-(--pd-on-pop)">
            <RichText text={slide.kicker} />
          </p>
        ) : null}
        <h1
          className={`${HEADING_FONT} text-[120px] leading-[1.02] font-extrabold tracking-[-0.02em] text-(--pd-on-bg)`}
        >
          <RichText text={slide.title} />
        </h1>
        {slide.subtitle ? (
          <p className="max-w-[1040px] text-[48px] leading-[1.3] font-semibold text-(--pd-on-bg)">
            <RichText text={slide.subtitle} />
          </p>
        ) : null}
      </div>
    </SlideFrame>
  );
}
