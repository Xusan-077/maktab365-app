import { useId, type ReactNode } from "react";
import { useLocale } from "next-intl";
import { formatNumber, snapToStep } from "@/lib/presentations/format";
import { cn } from "@/lib/utils/cn";
import { RichText } from "./RichText";

/** Slayd sarlavhasi (`h2`; sahifaning `h1` i — pleer sarlavhasidagi mavzu nomi). */
export function SlideHeading({ text, eyebrow }: { text: string; eyebrow?: ReactNode }) {
  return (
    <header className="flex flex-col gap-2">
      {eyebrow && (
        <p className="text-xs font-extrabold tracking-[0.08em] text-(--deck-accent) uppercase">
          {eyebrow}
        </p>
      )}
      <h2 className="deck-display text-[clamp(1.5rem,3.2vw,2.25rem)] leading-tight font-extrabold text-(--deck-ink)">
        <RichText text={text} />
      </h2>
    </header>
  );
}

/** «Bosib ko'ring» kabi interaktiv ishora. */
export function SlideHint({ children }: { children: ReactNode }) {
  return (
    <p className="deck-hint flex items-center gap-2 text-sm text-(--deck-muted)">{children}</p>
  );
}

export const DECK_CARD = "rounded-2xl border border-(--deck-line) bg-(--deck-surface)";

export const DECK_BUTTON =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition-colors disabled:pointer-events-none disabled:opacity-40";
export const DECK_BUTTON_PRIMARY = cn(
  DECK_BUTTON,
  "bg-(--deck-accent) text-(--deck-on-accent) hover:brightness-110",
);
export const DECK_BUTTON_GHOST = cn(
  DECK_BUTTON,
  "border border-(--deck-line) bg-(--deck-surface) text-(--deck-ink) hover:border-(--deck-accent)",
);

export interface SliderSpec {
  key: string;
  label: string;
  unit?: string;
  min: number;
  max: number;
  step: number;
}

/** Parametr slayderi: yorliq, joriy qiymat va `<input type=range>`. */
export function ParamSlider({
  spec,
  value,
  onChange,
}: {
  spec: SliderSpec;
  value: number;
  onChange: (value: number) => void;
}) {
  const id = useId();
  const locale = useLocale();
  const shown = `${formatNumber(value, locale)}${spec.unit ? ` ${spec.unit}` : ""}`;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <label htmlFor={id} className="font-bold text-(--deck-ink)">
          <RichText text={spec.label} />
        </label>
        <output htmlFor={id} className="font-bold text-(--deck-accent) tabular-nums">
          {shown}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={spec.min}
        max={spec.max}
        step={spec.step}
        value={value}
        aria-valuetext={shown}
        onChange={(event) => onChange(snapToStep(Number(event.target.value), spec.min, spec.step))}
        className="h-11 w-full cursor-pointer"
      />
    </div>
  );
}
