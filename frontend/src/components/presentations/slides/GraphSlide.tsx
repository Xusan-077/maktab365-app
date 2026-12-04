import { useMemo, useState, type PointerEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { tryCompileExpr } from "@/lib/presentations/expr";
import { formatNumber } from "@/lib/presentations/format";
import {
  findExtrema,
  findRoots,
  niceTicks,
  sampleCurve,
  type Point,
} from "@/lib/presentations/graph";
import { plainText } from "@/lib/presentations/rich-text";
import type { GraphSlideData } from "@/lib/presentations/types";
import { cn } from "@/lib/utils/cn";
import { RichText } from "../RichText";
import { DECK_CARD, ParamSlider, SlideHeading } from "../slide-parts";

const W = 640;
const H = 400;

const asRange = (
  value: readonly number[] | undefined,
  fallback: [number, number],
): [number, number] =>
  value && value.length === 2 && value[0]! < value[1]! ? [value[0]!, value[1]!] : fallback;

/**
 * `y = expr(x, params…)`: SVG grafik, parametr slayderlari, ildizlar va cho'qqi (tugma bilan
 * yoqiladi), kursor ostidagi nuqta. Ildiz/cho'qqi qiymatlari matn sifatida ham (ekran o'quvchi).
 */
export function GraphSlide({ slide }: { slide: GraphSlideData }) {
  const t = useTranslations("deck.graph");
  const locale = useLocale();
  const params = useMemo(() => slide.params ?? [], [slide.params]);
  const xRange = asRange(slide.x_range, [-6, 6]);
  const yRange = asRange(slide.y_range, [-6, 10]);
  const [values, setValues] = useState<Record<string, number>>(() =>
    Object.fromEntries(params.map((param) => [param.key, param.value])),
  );
  const [showRoots, setShowRoots] = useState(slide.show_roots !== false);
  const [showVertex, setShowVertex] = useState(Boolean(slide.show_vertex));
  const [hover, setHover] = useState<Point | null>(null);

  const compiled = useMemo(
    () => tryCompileExpr(slide.expr, ["x", ...params.map((param) => param.key)]),
    [slide.expr, params],
  );
  const fn = useMemo(
    () => (compiled ? (x: number) => compiled({ ...values, x }) : () => Number.NaN),
    [compiled, values],
  );
  const [x0, x1] = xRange;
  const [y0, y1] = yRange;
  const sx = (x: number) => ((x - x0) / (x1 - x0)) * W;
  const sy = (y: number) => H - ((y - y0) / (y1 - y0)) * H;

  const segments = useMemo(() => sampleCurve(fn, [x0, x1], [y0, y1]), [fn, x0, x1, y0, y1]);
  const roots = useMemo(
    () => (slide.show_roots !== false ? findRoots(fn, [x0, x1]) : []),
    [fn, x0, x1, slide.show_roots],
  );
  const extrema = useMemo(
    () => (slide.show_vertex ? findExtrema(fn, [x0, x1]) : []),
    [fn, x0, x1, slide.show_vertex],
  );
  const xTicks = niceTicks([x0, x1], 10);
  const yTicks = niceTicks([y0, y1], 8);
  const fmt = (value: number) => formatNumber(value, locale, 2);

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width === 0) return;
    const x = x0 + ((event.clientX - box.left) / box.width) * (x1 - x0);
    const y = fn(x);
    setHover(Number.isFinite(y) ? { x, y } : null);
  };

  const inView = (point: Point) => point.y >= y0 && point.y <= y1;
  const visibleExtrema = extrema.filter(inView);

  return (
    <div className="flex flex-col gap-4">
      <SlideHeading text={slide.heading} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <figure className="flex flex-col gap-2">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            role="img"
            aria-label={t("chartLabel", { expr: plainText(slide.expr) })}
            className={cn(DECK_CARD, "w-full cursor-crosshair touch-none")}
            onPointerMove={onPointerMove}
            onPointerLeave={() => setHover(null)}
          >
            <defs>
              <clipPath id={`${slide.id}-clip`}>
                <rect width={W} height={H} />
              </clipPath>
            </defs>
            {xTicks.map((x) => (
              <line key={`gx${x}`} x1={sx(x)} x2={sx(x)} y1={0} y2={H} stroke="var(--deck-line)" />
            ))}
            {yTicks.map((y) => (
              <line key={`gy${y}`} x1={0} x2={W} y1={sy(y)} y2={sy(y)} stroke="var(--deck-line)" />
            ))}
            {y0 <= 0 && y1 >= 0 && (
              <line
                x1={0}
                x2={W}
                y1={sy(0)}
                y2={sy(0)}
                stroke="var(--deck-muted)"
                strokeWidth={1.5}
              />
            )}
            {x0 <= 0 && x1 >= 0 && (
              <line
                x1={sx(0)}
                x2={sx(0)}
                y1={0}
                y2={H}
                stroke="var(--deck-muted)"
                strokeWidth={1.5}
              />
            )}
            {xTicks
              .filter((x) => x !== 0)
              .map((x) => (
                <text
                  key={`tx${x}`}
                  x={sx(x)}
                  y={Math.min(H - 4, Math.max(14, sy(0) + 16))}
                  textAnchor="middle"
                  fontSize={12}
                  fill="var(--deck-muted)"
                >
                  {fmt(x)}
                </text>
              ))}
            {yTicks
              .filter((y) => y !== 0)
              .map((y) => (
                <text
                  key={`ty${y}`}
                  x={Math.min(W - 6, Math.max(6, sx(0) + 6))}
                  y={sy(y) + 4}
                  fontSize={12}
                  fill="var(--deck-muted)"
                >
                  {fmt(y)}
                </text>
              ))}
            <g clipPath={`url(#${slide.id}-clip)`}>
              {showVertex &&
                visibleExtrema.map((point) => (
                  <line
                    key={`s${point.x}`}
                    x1={sx(point.x)}
                    x2={sx(point.x)}
                    y1={0}
                    y2={H}
                    stroke="var(--deck-cb)"
                    strokeWidth={1.5}
                    strokeDasharray="5 5"
                  />
                ))}
              {segments.map((segment, index) => (
                <polyline
                  key={index}
                  data-testid="graph-curve"
                  points={segment
                    .map((point) => `${sx(point.x).toFixed(2)},${sy(point.y).toFixed(2)}`)
                    .join(" ")}
                  fill="none"
                  stroke="var(--deck-accent)"
                  strokeWidth={3.2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              ))}
              {showRoots &&
                roots.map((root) => (
                  <circle
                    key={`r${fmt(root)}`}
                    className="deck-pop"
                    cx={sx(root)}
                    cy={sy(0)}
                    r={7}
                    fill="white"
                    stroke="var(--deck-cc)"
                    strokeWidth={3.5}
                  />
                ))}
              {showVertex &&
                visibleExtrema.map((point) => (
                  <circle
                    key={`v${fmt(point.x)}`}
                    className="deck-pop"
                    cx={sx(point.x)}
                    cy={sy(point.y)}
                    r={7}
                    fill="var(--deck-cb)"
                  />
                ))}
              {hover && inView(hover) && (
                <circle
                  cx={sx(hover.x)}
                  cy={sy(hover.y)}
                  r={6}
                  fill="var(--deck-accent)"
                  stroke="white"
                  strokeWidth={2}
                />
              )}
            </g>
          </svg>
          <figcaption
            className="min-h-5 text-sm text-(--deck-muted) tabular-nums"
            aria-live="polite"
          >
            {hover
              ? t("point", { x: fmt(hover.x), y: fmt(hover.y) })
              : slide.caption && <RichText text={slide.caption} />}
          </figcaption>
        </figure>

        <div className="flex flex-col gap-4">
          {params.length > 0 && (
            <div className={cn(DECK_CARD, "flex flex-col gap-2 p-4")}>
              {params.map((param) => (
                <ParamSlider
                  key={param.key}
                  spec={param}
                  value={values[param.key] ?? param.value}
                  onChange={(value) =>
                    setValues((previous) => ({ ...previous, [param.key]: value }))
                  }
                />
              ))}
            </div>
          )}
          {(slide.show_roots !== false || slide.show_vertex) && (
            <div className="flex flex-wrap gap-2">
              {slide.show_roots !== false && (
                <button
                  type="button"
                  aria-pressed={showRoots}
                  onClick={() => setShowRoots((value) => !value)}
                  className={toggleClass(showRoots)}
                >
                  {t("roots")}
                </button>
              )}
              {slide.show_vertex && (
                <button
                  type="button"
                  aria-pressed={showVertex}
                  onClick={() => setShowVertex((value) => !value)}
                  className={toggleClass(showVertex)}
                >
                  {t("vertex")}
                </button>
              )}
            </div>
          )}
          <dl
            className="flex flex-col gap-1 text-sm tabular-nums"
            aria-live="polite"
            data-testid="graph-facts"
          >
            {showRoots && (
              <div className="flex gap-2">
                <dt className="font-bold">{t("roots")}:</dt>
                <dd>
                  {roots.length ? roots.map((root) => `x = ${fmt(root)}`).join("; ") : t("noRoots")}
                </dd>
              </div>
            )}
            {showVertex && visibleExtrema.length > 0 && (
              <div className="flex gap-2">
                <dt className="font-bold">{t("vertex")}:</dt>
                <dd>
                  {visibleExtrema.map((point) => `(${fmt(point.x)}; ${fmt(point.y)})`).join(", ")}
                </dd>
              </div>
            )}
          </dl>
        </div>
      </div>
    </div>
  );
}

function toggleClass(active: boolean) {
  return cn(
    "inline-flex min-h-11 items-center rounded-full border-[1.5px] px-4 text-sm font-bold transition-colors",
    active
      ? "border-(--deck-accent) bg-(--deck-accent) text-(--deck-on-accent)"
      : "border-(--deck-line) bg-(--deck-surface) text-(--deck-ink) hover:border-(--deck-accent)",
  );
}
