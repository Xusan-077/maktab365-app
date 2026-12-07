"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import { donutSegments, nearestIndex, niceScale } from "@/lib/admin/overview";

/* Admin bosh sahifasining diagrammalari: bitta o'qli ko'p seriyali chiziq, halqa va qatlamli
   ustunlar. Rang — faqat identifikatsiya; har birida legenda/yozuv va jadval ko'rinishi bor. */

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    // ResizeObserver bo'lmagan muhit (eski brauzer, jsdom) — bir marta o'lchanadi.
    if (typeof ResizeObserver === "undefined") {
      setWidth(node.getBoundingClientRect().width || 600);
      return;
    }
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(node);
    setWidth(node.getBoundingClientRect().width);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

export interface LineSeries {
  key: string;
  label: string;
  color: string;
  values: number[];
}

const HEIGHT = 260;
const PAD = { top: 12, right: 12, bottom: 28, left: 40 };

/**
 * Ko'p seriyali chiziqli diagramma (bitta o'q — hammasi «son»): kursor/barmoq yoki ←/→ bilan
 * kun tanlanadi — vertikal chiziq, nuqtalar va barcha seriyalar qiymati tooltip'da.
 */
export function LineChart({
  series,
  labels,
  axisEvery,
  label,
  tooltipTitle,
  testId,
}: {
  series: LineSeries[];
  /** X o'qi yozuvlari (har nuqta uchun). */
  labels: string[];
  /** Har nechanchi yozuv o'qda ko'rsatiladi (oxiridan sanab). */
  axisEvery: number;
  label: string;
  tooltipTitle?: (index: number) => string;
  testId?: string;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const count = labels.length;
  const max = Math.max(0, ...series.flatMap((s) => s.values));
  const scale = niceScale(max);
  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (count <= 1 ? plotW / 2 : (i / (count - 1)) * plotW);
  const y = (v: number) => PAD.top + plotH - (v / scale.max) * plotH;

  const onKey = (event: KeyboardEvent) => {
    const current = active ?? count - 1;
    const next =
      event.key === "ArrowLeft"
        ? current - 1
        : event.key === "ArrowRight"
          ? current + 1
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? count - 1
              : null;
    if (event.key === "Escape") return setActive(null);
    if (next === null) return;
    event.preventDefault();
    setActive(Math.min(count - 1, Math.max(0, next)));
  };

  const tipLeft = active === null ? 0 : x(active);
  const flip = tipLeft > width / 2;

  return (
    <div
      ref={ref}
      className="focus-visible:ring-ring relative w-full rounded-lg outline-none focus-visible:ring-4"
      tabIndex={0}
      role="group"
      aria-label={label}
      onKeyDown={onKey}
      onBlur={() => setActive(null)}
      data-testid={testId}
    >
      {width > 0 && (
        <svg width={width} height={HEIGHT} aria-hidden className="block overflow-visible">
          {scale.ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={PAD.left}
                x2={width - PAD.right}
                y1={y(tick)}
                y2={y(tick)}
                className="stroke-border"
                strokeDasharray={tick === 0 ? undefined : "2 4"}
              />
              <text
                x={PAD.left - 8}
                y={y(tick)}
                dy="0.32em"
                textAnchor="end"
                className="fill-muted text-[11px] tabular-nums"
              >
                {tick}
              </text>
            </g>
          ))}
          {labels.map((text, i) =>
            (count - 1 - i) % axisEvery === 0 ? (
              <text
                key={i}
                x={x(i)}
                y={HEIGHT - 8}
                textAnchor="middle"
                className="fill-muted text-[11px]"
              >
                {text}
              </text>
            ) : null,
          )}
          {series.map((s) => (
            <path
              key={s.key}
              d={s.values.map((v, i) => `${i === 0 ? "M" : "L"}${x(i)},${y(v)}`).join("")}
              fill="none"
              stroke={s.color}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}
          {active !== null && (
            <g>
              <line
                x1={x(active)}
                x2={x(active)}
                y1={PAD.top}
                y2={PAD.top + plotH}
                className="stroke-muted"
                strokeWidth={1}
              />
              {series.map((s) => (
                <circle
                  key={s.key}
                  cx={x(active)}
                  cy={y(s.values[active] ?? 0)}
                  r={4.5}
                  fill={s.color}
                  className="stroke-surface"
                  strokeWidth={2}
                />
              ))}
            </g>
          )}
          <rect
            x={PAD.left}
            y={0}
            width={plotW}
            height={HEIGHT}
            fill="transparent"
            onPointerMove={(event) => {
              const box = event.currentTarget.getBoundingClientRect();
              setActive(nearestIndex(event.clientX - box.left, box.width, count));
            }}
            onPointerLeave={() => setActive(null)}
          />
        </svg>
      )}
      {active !== null && (
        <div
          role="status"
          className="border-border bg-surface pointer-events-none absolute top-2 z-10 min-w-44 rounded-lg border px-3 py-2 text-sm shadow-lg"
          style={flip ? { right: width - tipLeft + 12 } : { left: tipLeft + 12 }}
          data-testid={testId ? `${testId}-tooltip` : undefined}
        >
          <p className="mb-1 font-semibold">{tooltipTitle?.(active) ?? labels[active]}</p>
          <ul className="flex flex-col gap-0.5">
            {series.map((s) => (
              <li key={s.key} className="flex items-center gap-2">
                <span
                  aria-hidden
                  className="size-2.5 rounded-full"
                  style={{ background: s.color }}
                />
                <span className="text-muted flex-1">{s.label}</span>
                <span className="font-semibold tabular-nums">{s.values[active] ?? 0}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Legenda: har seriya — tugma (yashirish/ko'rsatish), yonida davrdagi jami (to'g'ridan-to'g'ri yozuv). */
export function SeriesLegend({
  items,
  hidden,
  onToggle,
  label,
}: {
  items: { key: string; label: string; color: string; total: number }[];
  hidden: ReadonlySet<string>;
  onToggle: (key: string) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {items.map((item) => {
        const on = !hidden.has(item.key);
        return (
          <button
            key={item.key}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(item.key)}
            className={cn(
              "border-border focus-visible:ring-ring inline-flex min-h-9 items-center gap-2 rounded-full border px-3 text-sm transition-colors focus-visible:ring-4 focus-visible:outline-none",
              on ? "bg-surface" : "bg-subtle text-muted",
            )}
            data-testid={`legend-${item.key}`}
          >
            <span
              aria-hidden
              className={cn("size-2.5 rounded-full", !on && "opacity-40")}
              style={{ background: item.color }}
            />
            <span className={cn(!on && "line-through")}>{item.label}</span>
            <span className="font-semibold tabular-nums">{item.total}</span>
          </button>
        );
      })}
    </div>
  );
}

export interface DonutItem {
  key: string;
  label: string;
  value: number;
  color: string;
}

/** Halqa diagramma: bo'lak yoki legenda ustiga kelinsa markazda nom va qiymat. */
export function DonutChart({
  items,
  centerLabel,
  centerValue,
  label,
  percentLabel,
  testId,
}: {
  items: DonutItem[];
  centerLabel: string;
  centerValue: number;
  label: string;
  percentLabel: (percent: number) => string;
  testId?: string;
}) {
  const [active, setActive] = useState<string | null>(null);
  const size = 180;
  const stroke = 22;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const gap = 2;
  const segments = donutSegments(items);
  const current = segments.find((segment) => segment.key === active);
  return (
    <div className="flex flex-col items-center gap-5" data-testid={testId}>
      <div className="relative shrink-0" role="img" aria-label={label}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            className="stroke-subtle"
            strokeWidth={stroke}
          />
          {segments.map((segment) => {
            const length = segment.share * circumference;
            const visible = segments.length > 1 ? Math.max(0, length - gap) : length;
            return (
              <circle
                key={segment.key}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={segment.color}
                strokeWidth={active === segment.key ? stroke + 6 : stroke}
                strokeDasharray={`${visible} ${circumference - visible}`}
                strokeDashoffset={-segment.start * circumference}
                className="transition-[stroke-width] duration-150 motion-reduce:transition-none"
                opacity={active && active !== segment.key ? 0.45 : 1}
                onPointerEnter={() => setActive(segment.key)}
                onPointerLeave={() => setActive(null)}
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-2xl font-bold tabular-nums">
            {current ? current.value : centerValue}
          </span>
          <span className="text-muted max-w-24 text-xs">
            {current ? current.label : centerLabel}
          </span>
        </div>
      </div>
      <ul className="flex w-full flex-col gap-1.5">
        {items.map((item) => {
          const total = items.reduce((sum, entry) => sum + entry.value, 0);
          const percent = total === 0 ? 0 : Math.round((item.value / total) * 100);
          return (
            <li key={item.key}>
              <button
                type="button"
                className={cn(
                  "hover:bg-subtle focus-visible:ring-ring flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm focus-visible:ring-4 focus-visible:outline-none",
                  active === item.key && "bg-subtle",
                )}
                onPointerEnter={() => setActive(item.key)}
                onPointerLeave={() => setActive(null)}
                onFocus={() => setActive(item.key)}
                onBlur={() => setActive(null)}
              >
                <span
                  aria-hidden
                  className="size-3 rounded-sm"
                  style={{ background: item.color }}
                />
                <span className="flex-1">{item.label}</span>
                <span className="font-semibold tabular-nums">{item.value}</span>
                <span className="text-muted w-12 text-right text-xs tabular-nums">
                  {percentLabel(percent)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export interface StackSegment {
  key: string;
  label: string;
  value: number;
  /** Rang klassi (holat ranglari) yoki CSS rang. */
  className?: string;
  color?: string;
}

/**
 * Gorizontal qatlamli ustun: bo'laklar orasida 2px oraliq, bo'lak ustiga kelinsa tooltip.
 * `max` berilsa — ustunlar umumiy shkalada (aks holda har qator 100%).
 */
export function StackedBar({
  segments,
  max,
  label,
  testId,
}: {
  segments: StackSegment[];
  max?: number;
  label: string;
  testId?: string;
}) {
  const [active, setActive] = useState<string | null>(null);
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  const scale = Math.max(1, max ?? total);
  const current = segments.find((segment) => segment.key === active);
  return (
    <div className="relative" data-testid={testId}>
      <div
        role="img"
        aria-label={label}
        className="bg-subtle flex h-3 w-full gap-0.5 overflow-hidden rounded-full"
      >
        <div className="flex h-full gap-0.5" style={{ width: `${(total / scale) * 100}%` }}>
          {segments
            .filter((segment) => segment.value > 0)
            .map((segment) => (
              <span
                key={segment.key}
                className={cn(
                  "h-full transition-opacity first:rounded-l-full last:rounded-r-full motion-reduce:transition-none",
                  segment.className,
                  active && active !== segment.key && "opacity-40",
                )}
                style={{ flexGrow: segment.value, background: segment.color }}
                onPointerEnter={() => setActive(segment.key)}
                onPointerLeave={() => setActive(null)}
              />
            ))}
        </div>
      </div>
      {current && (
        <span
          role="status"
          className="border-border bg-surface pointer-events-none absolute -top-9 left-1/2 z-10 -translate-x-1/2 rounded-md border px-2 py-1 text-xs whitespace-nowrap shadow-md"
        >
          {current.label}: <b className="tabular-nums">{current.value}</b>
        </span>
      )}
    </div>
  );
}

/** Jadval ko'rinishi (ekran o'qigichlar va aniq qiymatlar uchun). */
export function ChartTable({
  summary,
  head,
  rows,
}: {
  summary: string;
  head: string[];
  rows: (string | number)[][];
}) {
  return (
    <details className="text-sm">
      <summary className="text-link cursor-pointer select-none">{summary}</summary>
      <div className="mt-2 max-h-72 overflow-auto">
        <table className="w-full text-left">
          <thead className="text-muted border-border bg-surface sticky top-0 border-b">
            <tr>
              {head.map((cell, i) => (
                <th key={i} className={cn("py-1 pr-3 font-medium", i > 0 && "text-right")}>
                  {cell}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-border divide-y">
            {rows.map((row, r) => (
              <tr key={r}>
                {row.map((cell, i) => (
                  <td key={i} className={cn("py-1 pr-3", i > 0 && "text-right tabular-nums")}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export function Legend({
  items,
}: {
  items: { key: string; label: ReactNode; className?: string; color?: string }[];
}) {
  return (
    <ul className="text-muted flex flex-wrap gap-x-4 gap-y-1 text-xs">
      {items.map((item) => (
        <li key={item.key} className="flex items-center gap-1.5">
          <span
            aria-hidden
            className={cn("size-2.5 rounded-sm", item.className)}
            style={{ background: item.color }}
          />
          {item.label}
        </li>
      ))}
    </ul>
  );
}
