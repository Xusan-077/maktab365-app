import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { tryCompileExpr } from "@/lib/presentations/expr";
import { fillDemoTemplate } from "@/lib/presentations/format";
import type { GlossaryDemo, GlossaryItem, GlossarySlideData } from "@/lib/presentations/types";
import { cn } from "@/lib/utils/cn";
import { RichText } from "../RichText";
import { DECK_CARD, ParamSlider, SlideHeading, SlideHint } from "../slide-parts";

/** Belgi qisqa (≤ 3 belgi) bo'lsa — katta formula shrifti, aks holda matn. */
const isSymbolic = (symbol: string) => [...symbol].length <= 3;

function Demo({ demo }: { demo: GlossaryDemo }) {
  const locale = useLocale();
  const [n, setN] = useState(demo.value);
  const fn = useMemo(() => tryCompileExpr(demo.expr, ["n"]), [demo.expr]);
  const result = fn ? fn({ n }) : Number.NaN;
  return (
    <div className="mt-auto flex flex-col gap-2 rounded-xl bg-(--deck-accent-soft) p-3">
      <ParamSlider
        spec={{ key: "n", label: demo.label, min: demo.min, max: demo.max, step: demo.step }}
        value={n}
        onChange={setN}
      />
      <p aria-live="polite" className="text-lg font-bold text-(--deck-ink) tabular-nums">
        {fillDemoTemplate(demo, n, result, locale)}
      </p>
    </div>
  );
}

function Detail({ item }: { item: GlossaryItem }) {
  const t = useTranslations("deck.slides");
  return (
    <div className={cn(DECK_CARD, "deck-enter flex flex-col gap-3 p-5")} aria-live="polite">
      <p
        aria-hidden
        className={cn(
          "leading-none font-bold text-(--deck-accent)",
          isSymbolic(item.symbol) ? "font-book text-6xl" : "deck-display text-4xl",
        )}
      >
        {item.symbol}
      </p>
      <h3 className="deck-display text-xl font-extrabold">
        <RichText text={item.name} />
      </h3>
      <p className="text-(--deck-muted)">
        <RichText text={item.rule} />
      </p>
      {item.example && (
        <p className="text-(--deck-ink)">
          <span className="font-bold text-(--deck-accent)">{t("example")} </span>
          <RichText text={item.example} />
        </p>
      )}
      {item.demo && <Demo key={item.symbol} demo={item.demo} />}
    </div>
  );
}

export function GlossarySlide({ slide }: { slide: GlossarySlideData }) {
  const t = useTranslations("deck.slides");
  const [selected, setSelected] = useState(0);
  const item = slide.items[selected] ?? slide.items[0]!;
  return (
    <div className="flex flex-col gap-5">
      <SlideHeading text={slide.heading} />
      <SlideHint>{t("tapToExplore")}</SlideHint>
      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <ul className="grid grid-cols-3 content-start gap-2.5">
          {slide.items.map((entry, index) => (
            <li key={index}>
              <button
                type="button"
                aria-pressed={index === selected}
                aria-label={entry.name}
                onClick={() => setSelected(index)}
                className={cn(
                  "flex aspect-square w-full items-center justify-center rounded-2xl border-[1.5px] p-1 text-center font-bold transition-[transform,border-color,background-color] hover:-translate-y-0.5 hover:-rotate-2",
                  isSymbolic(entry.symbol) ? "font-book text-4xl" : "text-sm leading-tight",
                  index === selected
                    ? "border-(--deck-accent) bg-(--deck-accent-soft) text-(--deck-accent)"
                    : "border-(--deck-line) bg-(--deck-surface) text-(--deck-ink) hover:border-(--deck-accent)",
                )}
              >
                {entry.symbol}
              </button>
            </li>
          ))}
        </ul>
        <Detail key={selected} item={item} />
      </div>
    </div>
  );
}
