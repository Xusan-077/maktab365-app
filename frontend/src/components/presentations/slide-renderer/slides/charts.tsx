"use client";

import type { ResolvedKind } from "@/lib/presentations/slide-renderer/theme";
import type { CategoryChartSlide, PieChartSlide } from "@/lib/presentations/slide-renderer/slides";
import { FitText } from "../FitText";
import { SIZE, SlideHeading, useFonts, useKind } from "../parts";
import { useAreaWidth, useBodyHeight } from "./area";

/**
 * Diagramma ranglari temadan: accent, ikkinchi accent va ularning matn/oq bilan aralashmalari
 * (qatorlar va doira bo'laklari ajralib tursin).
 */
function palette(colors: ResolvedKind["colors"]): string[] {
  const { accent, accent2, text } = colors;
  // Yorqinligi bilan ham farqlanadi: to'q accent → och accent2 → oqartirilgan → kulrang → ...
  return [
    accent,
    accent2,
    `color-mix(in srgb, ${accent} 40%, white)`,
    `color-mix(in srgb, ${text} 45%, white)`,
    `color-mix(in srgb, ${accent2} 35%, white)`,
    `color-mix(in srgb, ${accent} 55%, ${text})`,
  ];
}

/** Qiymat yozuvi: butun son — o'zi, kasr — 2 xonagacha (`12.5`). */
export const formatValue = (value: number) => String(Number(value.toFixed(2)));

const VALUE_PX = 32;

function Legend({ items }: { items: { label: string; color: string }[] }) {
  const fonts = useFonts();
  return (
    <ul className="flex shrink-0 flex-wrap items-center gap-x-[40px] gap-y-[8px]">
      {items.map((item, index) => (
        <li
          key={index}
          className="flex items-center gap-[14px] text-[30px]"
          style={{ fontFamily: fonts.body }}
        >
          <span
            aria-hidden="true"
            className="size-[28px] shrink-0 rounded-[6px]"
            style={{ background: item.color }}
          />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

// --- bar_chart, line_chart: toifalar bo'yicha ustunlar yoki chiziq (1–3 qator), qiymatlar yozilgan ---

export function CategoryChartView({ slide }: { slide: CategoryChartSlide }) {
  const { colors } = useKind();
  const fonts = useFonts();
  const colorsOf = palette(colors);
  const count = slide.categories.length;
  const values = slide.series.flatMap((series) => series.values);
  const low = Math.min(0, ...values);
  let high = Math.max(0, ...values);
  if (high === low) high = low + 1;
  // Qiymat yozuvlari uchun tepada (manfiy bo'lsa pastda ham) joy.
  const padTop = 13;
  const padBottom = low < 0 ? 13 : 0;
  const y = (value: number) =>
    padTop + ((high - value) / (high - low)) * (100 - padTop - padBottom);
  const zero = y(0);
  const x = (index: number) => ((index + 0.5) / count) * 100;
  const legend = slide.series.length > 1;
  const unit = slide.unit?.trim();
  const columns = { gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` };

  return (
    <SlideHeading title={slide.title}>
      <div className="flex min-h-0 flex-1 flex-col gap-[14px]">
        {(legend || unit) && (
          <div className="flex shrink-0 items-center justify-between gap-[24px]">
            {legend ? (
              <Legend
                items={slide.series.map((series, index) => ({
                  label: series.name,
                  color: colorsOf[index],
                }))}
              />
            ) : (
              <span />
            )}
            {unit && (
              <span className="text-[30px]" style={{ color: colors.muted }}>
                {unit}
              </span>
            )}
          </div>
        )}
        <div className="relative min-h-0 flex-1" data-testid="slide-chart">
          <div
            aria-hidden="true"
            className="absolute inset-x-0"
            style={{ top: `${zero}%`, height: 3, background: colors.muted, opacity: 0.6 }}
          />
          {slide.type === "bar_chart"
            ? slide.categories.map((_, index) => {
                const width = 70 / count / slide.series.length;
                return slide.series.map((series, s) => {
                  const value = series.values[index] ?? 0;
                  const top = Math.min(y(value), zero);
                  const left = x(index) - (width * slide.series.length) / 2 + width * s;
                  return (
                    <div key={`${index}-${s}`}>
                      <div
                        className="absolute rounded-t-[8px]"
                        style={{
                          left: `${left}%`,
                          width: `calc(${width}% - 6px)`,
                          top: `${top}%`,
                          height: `${Math.abs(y(value) - zero)}%`,
                          background: colorsOf[s],
                        }}
                      />
                      <span
                        className="absolute -translate-x-1/2 text-center font-bold whitespace-nowrap"
                        style={{
                          left: `calc(${left + width / 2}% - 3px)`,
                          top: value >= 0 ? `${top}%` : `${y(value)}%`,
                          transform: `translate(-50%, ${value >= 0 ? "-115%" : "15%"})`,
                          fontSize: VALUE_PX,
                          color: colors.text,
                        }}
                      >
                        {formatValue(value)}
                      </span>
                    </div>
                  );
                });
              })
            : slide.series.map((series, s) => (
                <div key={s}>
                  <svg
                    aria-hidden="true"
                    className="absolute inset-0 size-full overflow-visible"
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                  >
                    <polyline
                      points={series.values.map((value, i) => `${x(i)},${y(value)}`).join(" ")}
                      fill="none"
                      stroke={colorsOf[s]}
                      strokeWidth={6}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  </svg>
                  {series.values.map((value, i) => (
                    <div key={i}>
                      <div
                        className="absolute size-[22px] -translate-x-1/2 -translate-y-1/2 rounded-full"
                        style={{ left: `${x(i)}%`, top: `${y(value)}%`, background: colorsOf[s] }}
                      />
                      <span
                        className="absolute font-bold whitespace-nowrap"
                        style={{
                          left: `${x(i)}%`,
                          top: `${y(value)}%`,
                          transform: "translate(-50%, -140%)",
                          fontSize: VALUE_PX,
                          color: colors.text,
                        }}
                      >
                        {formatValue(value)}
                      </span>
                    </div>
                  ))}
                </div>
              ))}
        </div>
        <div className="grid h-[76px] shrink-0" style={columns}>
          {slide.categories.map((category, index) => (
            <FitText
              key={index}
              text={category}
              max={SIZE.body * 0.85}
              anchor="top"
              align="center"
              lineHeight={1.1}
              className="px-[6px]"
              font={fonts.body}
              group="chart-category"
            />
          ))}
        </div>
      </div>
    </SlideHeading>
  );
}

// --- pie_chart: doira (bo'laklar ulushi) va yonida rang, nom va foiz ---

export function PieChartView({ slide }: { slide: PieChartSlide }) {
  const { colors } = useKind();
  const fonts = useFonts();
  const width = useAreaWidth();
  const height = useBodyHeight();
  const colorsOf = palette(colors);
  const total = slide.items.reduce((sum, item) => sum + item.value, 0) || 1;
  const shares = slide.items.map((item) => (item.value / total) * 100);
  const stops = shares.map((share, index) => {
    const start = shares.slice(0, index).reduce((sum, value) => sum + value, 0);
    return `${colorsOf[index % colorsOf.length]} ${start}% ${start + share}%`;
  });
  const size = Math.round(Math.min(height, width * 0.42));
  return (
    <SlideHeading title={slide.title}>
      <div className="flex min-h-0 flex-1 items-center gap-[64px]">
        <div
          aria-hidden="true"
          className="shrink-0 rounded-full"
          style={{ width: size, height: size, background: `conic-gradient(${stops.join(", ")})` }}
          data-testid="slide-chart"
        />
        <ul
          className="grid min-h-0 min-w-0 flex-1 content-center self-stretch"
          style={{ gridTemplateRows: `repeat(${slide.items.length}, minmax(0, 96px))`, rowGap: 8 }}
        >
          {slide.items.map((item, index) => (
            <li key={index} className="flex min-h-0 items-center gap-[24px]">
              <span
                aria-hidden="true"
                className="size-[36px] shrink-0 rounded-[8px]"
                style={{ background: colorsOf[index % colorsOf.length] }}
              />
              <FitText
                text={item.label}
                max={SIZE.body}
                anchor="middle"
                className="h-full flex-1"
                font={fonts.body}
                group="pie-label"
              />
              <span
                className="shrink-0 font-bold"
                style={{ fontSize: SIZE.body, fontFamily: fonts.heading, color: colors.accentText }}
              >
                {`${Math.round((item.value / total) * 100)}%`}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </SlideHeading>
  );
}
