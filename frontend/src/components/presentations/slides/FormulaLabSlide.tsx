import { useMemo, useState } from "react";
import { useLocale } from "next-intl";
import { tryCompileExpr } from "@/lib/presentations/expr";
import { formatNumber } from "@/lib/presentations/format";
import type { FormulaLabSlideData } from "@/lib/presentations/types";
import { cn } from "@/lib/utils/cn";
import { RichText, TexMath } from "../RichText";
import { DECK_CARD, ParamSlider, SlideHeading } from "../slide-parts";

/** Formula + slayderlar → jonli natija. */
export function FormulaLabSlide({ slide }: { slide: FormulaLabSlideData }) {
  const locale = useLocale();
  const [values, setValues] = useState<Record<string, number>>(() =>
    Object.fromEntries(slide.inputs.map((input) => [input.key, input.value])),
  );
  const fn = useMemo(
    () =>
      tryCompileExpr(
        slide.expr,
        slide.inputs.map((input) => input.key),
      ),
    [slide.expr, slide.inputs],
  );
  const result = fn ? fn(values) : Number.NaN;
  const decimals = slide.result.decimals ?? 2;
  const unit = slide.result.unit ? ` ${slide.result.unit}` : "";

  return (
    <div className="flex flex-col gap-5">
      <SlideHeading text={slide.heading} />
      <div className={cn(DECK_CARD, "overflow-x-auto px-4 py-5 text-center text-2xl")}>
        <TexMath tex={slide.formula_latex} display />
      </div>
      <div className="grid gap-5 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className={cn(DECK_CARD, "flex flex-col gap-2 p-4")}>
          {slide.inputs.map((input) => (
            <ParamSlider
              key={input.key}
              spec={input}
              value={values[input.key] ?? input.value}
              onChange={(value) => setValues((previous) => ({ ...previous, [input.key]: value }))}
            />
          ))}
        </div>
        <div className="flex flex-col justify-center gap-1 rounded-2xl bg-(--deck-accent) p-6 text-(--deck-on-accent)">
          <p className="text-sm font-bold opacity-90">
            <RichText text={slide.result.label} />
          </p>
          <output
            aria-live="polite"
            data-testid="formula-result"
            className="deck-display text-[clamp(2rem,5vw,3.25rem)] leading-none font-extrabold tabular-nums"
          >
            {formatNumber(result, locale, decimals)}
            {Number.isFinite(result) && unit}
          </output>
        </div>
      </div>
    </div>
  );
}
