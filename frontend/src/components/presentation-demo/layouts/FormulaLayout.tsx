import { useTranslations } from "next-intl";
import { TexMath } from "@/components/presentations/RichText";
import type { FormulaSlide } from "@/lib/presentation-demo/types";
import { cn } from "@/lib/utils/cn";
import { CARD, RichText, SlideFrame, SlideHeading } from "../parts";

export function FormulaLayout({ slide }: { slide: FormulaSlide }) {
  const t = useTranslations("presentationDemo.formula");
  // Izohli slaydda formula kartasi ixchamroq — ikkala karta ham sahnaga sig'sin.
  const hasLegend = Boolean(slide.legend?.length);
  return (
    <SlideFrame className={hasLegend ? "gap-[32px]" : "gap-[48px]"}>
      <SlideHeading text={slide.heading} />
      <div
        className={cn(
          CARD,
          "flex flex-col items-center gap-[16px] px-[64px] text-center",
          hasLegend ? "py-[32px]" : "py-[56px]",
        )}
      >
        <TexMath tex={slide.latex} display className="text-[64px] text-(--pd-ink)" />
        {slide.caption ? (
          <p className="max-w-[1400px] text-[36px] leading-[1.4] text-(--pd-muted)">
            <RichText text={slide.caption} />
          </p>
        ) : null}
      </div>
      {slide.legend?.length ? (
        <div className={cn(CARD, "flex flex-col gap-[16px] px-[56px] py-[32px]")}>
          <p className="text-[32px] font-bold text-(--pd-muted)">{t("where")}</p>
          <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-[40px] gap-y-[12px]">
            {slide.legend.map((item) => (
              <div key={item.symbol} className="contents">
                <dt className="min-w-[140px] text-[40px] font-bold text-(--pd-accent)">
                  <TexMath tex={item.symbol} />
                </dt>
                <dd className="text-[36px] leading-[1.4]">
                  <RichText text={item.text} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}
    </SlideFrame>
  );
}
