import { useTranslations } from "next-intl";
import type { ExampleSlide } from "@/lib/presentation-demo/types";
import { cn } from "@/lib/utils/cn";
import { CARD, RichText, SlideFrame, SlideHeading } from "../parts";

export function ExampleLayout({ slide }: { slide: ExampleSlide }) {
  const t = useTranslations("presentationDemo.example");
  return (
    <SlideFrame className="gap-[40px]">
      <SlideHeading text={slide.heading} />
      <p className={cn(CARD, "px-[48px] py-[32px] text-[40px] leading-[1.4]")}>
        <RichText text={slide.problem} />
      </p>
      <div className={cn(CARD, "flex flex-1 flex-col gap-[24px] px-[48px] py-[36px]")}>
        <p className="text-[30px] font-bold text-(--pd-muted)">{t("solution")}</p>
        <ol className="flex flex-col gap-[20px]">
          {slide.steps.map((step, index) => (
            <li key={index} className="flex items-baseline gap-[28px] text-[40px] leading-[1.35]">
              <span className="flex size-[56px] shrink-0 items-center justify-center self-center rounded-full bg-(--pd-accent) text-[28px] font-bold text-(--pd-on-accent)">
                {index + 1}
              </span>
              <span>
                <RichText text={step} />
              </span>
            </li>
          ))}
        </ol>
      </div>
      <p className="flex items-baseline gap-[24px] rounded-(--pd-radius-card) border-2 border-(--pd-good) bg-(--pd-good-soft) px-[48px] py-[28px] text-[40px] leading-[1.35] text-(--pd-ink)">
        <span className="font-bold text-(--pd-good)">{t("answer")}:</span>
        <span>
          <RichText text={slide.answer} />
        </span>
      </p>
    </SlideFrame>
  );
}
