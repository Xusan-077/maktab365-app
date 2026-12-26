"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export interface ColumnDatum {
  key: string;
  value: number;
  /** O'q ostidagi qisqa yozuv (bo'sh bo'lsa — ko'rsatilmaydi). */
  axisLabel?: string;
  /** Hover/fokusdagi to'liq yozuv. */
  tooltip: string;
}

/**
 * Bitta qatorli ustun diagramma (kunlik faollik, sinflar): ingichka ustunlar, ustun ustida hover
 * tooltip (hit maydoni — butun ustun balandligi), eng katta qiymat uchun yengil chiziq. Ekran
 * o'qigichlar uchun `label` va alohida jadval (`table`).
 */
export function ColumnChart({
  data,
  label,
  table,
  tableLabel,
  testId,
  className,
  color,
}: {
  /** Ustunlar rangi (seriya identifikatsiyasi); berilmasa — asosiy rang. */
  color?: string;
  data: ColumnDatum[];
  label: string;
  table: ReactNode;
  /** Jadval ko'rinishini ochuvchi yozuv. */
  tableLabel: string;
  testId?: string;
  className?: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(0, ...data.map((item) => item.value));
  const scale = Math.max(1, max);
  return (
    <div className={cn("flex flex-col gap-2", className)} data-testid={testId}>
      <div className="relative flex h-44 gap-3" onMouseLeave={() => setActive(null)}>
        <div
          aria-hidden
          className="text-muted flex w-6 shrink-0 flex-col justify-between text-right text-xs tabular-nums"
        >
          <span>{scale}</span>
          <span>0</span>
        </div>
        <div role="img" aria-label={label} className="relative flex min-w-0 flex-1 items-end">
          <i
            aria-hidden
            className="border-border absolute inset-x-0 top-2 border-t border-dashed"
          />
          <i aria-hidden className="bg-border absolute inset-x-0 bottom-0 h-px" />
          {data.map((item, index) => (
            <div
              key={item.key}
              onMouseEnter={() => setActive(index)}
              className="relative flex h-full min-w-0 flex-1 items-end justify-center px-px"
            >
              <div
                className={cn(
                  "w-full max-w-6 rounded-t-[4px] transition-opacity",
                  !color && "bg-primary-600",
                  active !== null && active !== index && "opacity-50",
                )}
                style={{
                  background: color,
                  height:
                    item.value > 0 ? `max(3px, calc(${(item.value / scale) * 100}% - 8px))` : 0,
                }}
              />
              {active === index && (
                <span
                  role="tooltip"
                  className={cn(
                    "bg-foreground text-background pointer-events-none absolute bottom-full z-10 mb-1 rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap shadow-md",
                    index < data.length / 3
                      ? "left-0"
                      : index > (data.length * 2) / 3
                        ? "right-0"
                        : "left-1/2 -translate-x-1/2",
                  )}
                >
                  {item.tooltip}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
      <div aria-hidden className="text-muted ml-9 flex text-xs">
        {data.map((item, index) => (
          <span
            key={item.key}
            className={cn(
              "flex min-w-0 flex-1 overflow-visible whitespace-nowrap tabular-nums",
              data.length > 12 && index === data.length - 1 ? "justify-end" : "justify-center",
            )}
          >
            {item.axisLabel}
          </span>
        ))}
      </div>
      <details className="text-sm">
        <summary className="text-link w-fit cursor-pointer">{tableLabel}</summary>
        <div className="mt-2 max-h-64 overflow-auto">{table}</div>
      </details>
    </div>
  );
}

export interface BarDatum {
  key: string;
  label: ReactNode;
  value: number;
  /** `2 ta · 40%` kabi o'ng tomondagi yozuv. */
  valueLabel: string;
  /** Rang klassi (identity: o'yin turi). Berilmasa — asosiy rang. */
  barClassName?: string;
  /** Rang belgisi (legend vazifasi: nom yonida). */
  swatch?: boolean;
  /** CSS rang (masalan `var(--chart-2)`). */
  color?: string;
  /** Fan ohangi (`subjectTone`): ustun fanning o'z rangida, nom yonida belgi. */
  subjectTone?: number;
}

function barColor(item: BarDatum): string | undefined {
  return item.color ?? (item.subjectTone === undefined ? undefined : "var(--subject)");
}

/** Gorizontal ulushlar (o'yin turlari, fanlar): nom va qiymat to'g'ridan-to'g'ri yozilgan. */
export function BarList({ data, testId }: { data: BarDatum[]; testId?: string }) {
  const max = Math.max(1, ...data.map((item) => item.value));
  const [active, setActive] = useState<string | null>(null);
  return (
    <ul className="flex flex-col gap-3" data-testid={testId} onMouseLeave={() => setActive(null)}>
      {data.map((item) => (
        <li
          key={item.key}
          className={cn(
            "flex flex-col gap-1.5 transition-opacity motion-reduce:transition-none",
            active !== null && active !== item.key && "opacity-50",
          )}
          data-subject-tone={item.subjectTone}
          onMouseEnter={() => setActive(item.key)}
        >
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2">
              {(item.swatch || item.subjectTone !== undefined || item.color) && (
                <i
                  aria-hidden
                  className={cn("size-2.5 shrink-0 rounded-full", item.barClassName)}
                  style={{ background: barColor(item) }}
                />
              )}
              <span className="text-foreground truncate font-medium">{item.label}</span>
            </span>
            <span className="text-muted shrink-0 tabular-nums">{item.valueLabel}</span>
          </div>
          <div className="bg-subtle h-2 overflow-hidden rounded-full">
            <div
              className={cn(
                "h-full rounded-full",
                item.barClassName ?? (barColor(item) ? undefined : "bg-primary-600"),
              )}
              style={{ width: `${(item.value / max) * 100}%`, background: barColor(item) }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
