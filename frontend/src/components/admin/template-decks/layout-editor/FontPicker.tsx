"use client";

import { Check } from "lucide-react";
import { fontStack, LAYOUT_FONTS } from "@/components/presentations/slide-renderer/fonts";
import { cn } from "@/lib/utils/cn";

/** Shrift tanlagich: har variant o'z shriftida ko'rinadi (o'zbek harflari bilan). */
export function FontPicker({
  value,
  label,
  sample,
  onChange,
}: {
  value: string;
  label: string;
  sample: string;
  onChange: (name: string) => void;
}) {
  const names: string[] = [...LAYOUT_FONTS];
  if (!names.includes(value)) names.unshift(value);
  return (
    <div
      role="group"
      aria-label={label}
      className="grid max-h-60 grid-cols-2 gap-1.5 overflow-y-auto pr-1"
      data-testid="field-font"
    >
      {names.map((name) => {
        const active = name === value;
        return (
          <button
            key={name}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(name)}
            title={name}
            className={cn(
              "relative flex min-h-14 flex-col items-start justify-center rounded-lg border px-2.5 py-1.5 text-left transition-colors",
              active
                ? "border-primary-600 bg-primary-50"
                : "border-border bg-surface hover:bg-subtle",
            )}
          >
            <span
              className="w-full truncate text-lg leading-tight"
              style={{ fontFamily: fontStack(name) }}
            >
              {sample}
            </span>
            <span className="text-muted w-full truncate text-xs">{name}</span>
            {active && (
              <Check
                className="text-primary-600 absolute top-1.5 right-1.5 size-3.5"
                aria-hidden="true"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
