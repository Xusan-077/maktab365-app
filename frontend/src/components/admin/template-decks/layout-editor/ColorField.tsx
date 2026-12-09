"use client";

import { useId, useState } from "react";
import { HexColorInput, HexColorPicker } from "react-colorful";
import { Check, Pipette } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export interface Swatch {
  value: string;
  label: string;
}

/** Rang: mavzu ranglari (bir bosishda), ixtiyoriy rang (`react-colorful`) va HEX maydoni. */
export function ColorField({
  label,
  hexLabel,
  customLabel,
  value,
  swatches,
  onChange,
}: {
  label: string;
  hexLabel: string;
  customLabel: string;
  value: string;
  swatches: Swatch[];
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const current = value.toUpperCase();
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label={label} className="flex flex-wrap gap-2">
        {swatches.map((swatch) => {
          const active = swatch.value.toUpperCase() === current;
          return (
            <button
              key={`${swatch.label}-${swatch.value}`}
              type="button"
              title={`${swatch.label} ${swatch.value}`}
              aria-label={`${swatch.label} ${swatch.value}`}
              aria-pressed={active}
              onClick={() => onChange(swatch.value)}
              style={{ backgroundColor: swatch.value }}
              className={cn(
                "border-border relative size-9 rounded-full border-2 transition-transform hover:scale-110",
                active && "ring-primary-600 ring-2 ring-offset-2",
              )}
            >
              {active && (
                <Check
                  className="absolute inset-0 m-auto size-4 text-white mix-blend-difference"
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={customLabel}
          title={customLabel}
          onClick={() => setOpen((v) => !v)}
          className={cn(
            "border-border bg-surface inline-flex size-9 items-center justify-center rounded-full border-2 border-dashed",
            open && "border-primary-600 text-primary-600",
          )}
          data-testid="color-swatch"
        >
          <Pipette className="size-4" aria-hidden="true" />
        </button>
      </div>
      <HexColorInput
        color={value}
        onChange={onChange}
        prefixed
        aria-label={hexLabel}
        className="border-border bg-surface min-h-10 w-full rounded-lg border px-3 font-mono text-sm uppercase"
        data-testid="color-hex"
      />
      {open && (
        <div id={panelId} className="[&_.react-colorful]:w-full">
          <HexColorPicker color={value} onChange={onChange} />
        </div>
      )}
    </div>
  );
}
