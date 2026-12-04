import { useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Check } from "lucide-react";
import { plainText } from "@/lib/presentations/rich-text";
import type { HotspotRegion, HotspotsSlideData } from "@/lib/presentations/types";
import { cn } from "@/lib/utils/cn";
import { RichText } from "../RichText";
import { DECK_CARD, SlideHeading, SlideHint } from "../slide-parts";

/** Maydon markazi (foizda) — belgi shu yerga qo'yiladi. */
function center(area: HotspotRegion["area"]): [number, number] {
  if (area.shape === "circle") return [area.cx, area.cy];
  if (area.shape === "rect") return [area.x + area.w / 2, area.y + area.h / 2];
  const points = area.points as unknown as [number, number][];
  const sum = points.reduce(([ax, ay], [x, y]) => [ax + x, ay + y], [0, 0]);
  return [sum[0] / points.length, sum[1] / points.length];
}

function Shape({ area }: { area: HotspotRegion["area"] }) {
  if (area.shape === "circle") return <ellipse cx={area.cx} cy={area.cy} rx={area.r} ry={area.r} />;
  if (area.shape === "rect")
    return <rect x={area.x} y={area.y} width={area.w} height={area.h} rx={1} />;
  const points = area.points as unknown as [number, number][];
  return <polygon points={points.map(([x, y]) => `${x},${y}`).join(" ")} />;
}

/**
 * Rasm ustida bosiladigan maydonlar (koordinatalar foizda). Har maydonda raqamli belgi; pastda
 * xuddi shu maydonlar tugmalar ro'yxati (klaviatura va ekran o'quvchi uchun asosiy boshqaruv).
 */
export function HotspotsSlide({ slide }: { slide: HotspotsSlideData }) {
  const t = useTranslations("deck.slides");
  const [active, setActive] = useState<string | null>(null);
  const [seen, setSeen] = useState<ReadonlySet<string>>(() => new Set());
  const open = (id: string) => {
    setActive(id);
    setSeen((previous) => (previous.has(id) ? previous : new Set(previous).add(id)));
  };
  const region = slide.regions.find((item) => item.id === active) ?? null;

  return (
    <div className="flex flex-col gap-4">
      <SlideHeading text={slide.heading} />
      <SlideHint>{t("hotspotsHint", { seen: seen.size, total: slide.regions.length })}</SlideHint>
      <div className="grid gap-5 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div
          className={cn(
            DECK_CARD,
            "relative mx-auto aspect-square w-full max-w-[28rem] overflow-hidden",
          )}
        >
          <Image
            src={slide.image_url}
            alt={plainText(slide.alt)}
            fill
            unoptimized
            sizes="28rem"
            className="object-fill"
          />
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden
            className="absolute inset-0 size-full"
          >
            {slide.regions.map((item) => (
              <g
                key={item.id}
                onClick={() => open(item.id)}
                className={cn(
                  "cursor-pointer transition-[fill,stroke]",
                  item.id === active
                    ? "fill-(--deck-accent)/25 stroke-(--deck-accent)"
                    : "fill-transparent stroke-transparent hover:fill-(--deck-accent)/15 hover:stroke-(--deck-accent)",
                )}
                strokeWidth={0.6}
              >
                <Shape area={item.area} />
              </g>
            ))}
          </svg>
          {slide.regions.map((item, index) => {
            const [x, y] = center(item.area);
            return (
              <span
                key={item.id}
                aria-hidden
                onClick={() => open(item.id)}
                style={{ left: `${x}%`, top: `${y}%` }}
                className={cn(
                  "absolute inline-flex size-7 -translate-1/2 cursor-pointer items-center justify-center rounded-full border-2 border-white text-xs font-extrabold shadow-md",
                  item.id === active
                    ? "bg-(--deck-accent) text-(--deck-on-accent)"
                    : seen.has(item.id)
                      ? "bg-(--deck-good) text-white"
                      : "bg-(--deck-hl) text-(--deck-ink)",
                )}
              >
                {index + 1}
              </span>
            );
          })}
        </div>
        <div className="flex flex-col gap-3">
          <ul className="flex flex-wrap gap-2">
            {slide.regions.map((item, index) => (
              <li key={item.id}>
                <button
                  type="button"
                  aria-pressed={item.id === active}
                  onClick={() => open(item.id)}
                  data-testid="hotspot"
                  className={cn(
                    "inline-flex min-h-11 items-center gap-2 rounded-full border-[1.5px] px-3 text-sm font-bold transition-colors",
                    item.id === active
                      ? "border-(--deck-accent) bg-(--deck-accent) text-(--deck-on-accent)"
                      : "border-(--deck-line) bg-(--deck-surface) hover:border-(--deck-accent)",
                  )}
                >
                  <span className="tabular-nums">{index + 1}.</span>
                  <RichText text={item.label} />
                  {seen.has(item.id) && item.id !== active && (
                    <Check className="size-4 text-(--deck-good)" aria-label={t("seen")} />
                  )}
                </button>
              </li>
            ))}
          </ul>
          <div aria-live="polite" className={cn(DECK_CARD, "min-h-32 p-5")}>
            {region ? (
              <div key={region.id} className="deck-enter flex flex-col gap-2">
                <h3 className="deck-display text-xl font-extrabold text-(--deck-accent)">
                  <RichText text={region.label} />
                </h3>
                <p>
                  <RichText text={region.text} />
                </p>
              </div>
            ) : (
              <p className="text-(--deck-muted)">{t("hotspotsEmpty")}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
