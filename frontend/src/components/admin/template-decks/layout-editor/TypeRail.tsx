"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { SlideRenderer } from "@/components/presentations/slide-renderer/SlideRenderer";
import {
  LAYOUT_GROUPS,
  type ElementLayout,
  type SlideLayouts,
} from "@/lib/presentations/slide-renderer/layout";
import type {
  SlideBackgrounds,
  TypeBackground,
} from "@/lib/presentations/slide-renderer/background";
import type { AnySlide } from "@/lib/presentations/slide-renderer/slides";
import type { ResolvedTheme } from "@/lib/presentations/slide-renderer/theme";
import { cn } from "@/lib/utils/cn";

/** Eskiz ekranga kirgandagina chiziladi; faqat o'z turining maketi o'zgarsa qayta chiziladi. */
const Thumb = memo(function Thumb({
  slide,
  theme,
  type,
  layout,
  background,
}: {
  slide: AnySlide;
  theme: ResolvedTheme;
  type: string;
  layout: Record<string, ElementLayout> | undefined;
  background: TypeBackground | undefined;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  const layouts = useMemo<SlideLayouts>(() => (layout ? { [type]: layout } : {}), [type, layout]);
  const backgrounds = useMemo<SlideBackgrounds>(
    () => (background ? { [type]: background } : {}),
    [type, background],
  );
  useEffect(() => {
    const element = ref.current;
    if (!element || seen) return;
    const observer = new IntersectionObserver(
      (entries) => entries.some((entry) => entry.isIntersecting) && setSeen(true),
      { rootMargin: "120px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [seen]);
  return (
    <div ref={ref} className="bg-subtle aspect-video w-full overflow-hidden">
      {seen && (
        <div className="pointer-events-none" aria-hidden="true">
          <SlideRenderer
            slide={slide}
            theme={theme}
            layouts={layouts}
            backgrounds={backgrounds}
            placeholders
          />
        </div>
      )}
    </div>
  );
});

/** Chap panel: slayd turlari jonli eskizlar bilan, guruhlangan; sozlanganida nuqta. */
export function TypeRail({
  current,
  onSelect,
  customized,
  slides,
  theme,
  layouts,
  backgrounds,
}: {
  current: string;
  onSelect: (type: string) => void;
  customized: ReadonlySet<string>;
  slides: Record<string, AnySlide>;
  theme: ResolvedTheme;
  layouts: SlideLayouts;
  backgrounds: SlideBackgrounds;
}) {
  const t = useTranslations("slideRenderer.layout");
  return (
    <nav aria-label={t("slideType")} className="flex flex-col gap-5" data-testid="type-rail">
      {LAYOUT_GROUPS.map((group) => (
        <div key={group.key} className="flex flex-col gap-2">
          <h3 className="text-muted px-1 text-xs font-semibold">{t(`groups.${group.key}`)}</h3>
          <ul className="grid grid-cols-2 gap-2 lg:grid-cols-1 xl:grid-cols-2">
            {group.types.map((type) => {
              const active = type === current;
              return (
                <li key={type}>
                  <button
                    type="button"
                    onClick={() => onSelect(type)}
                    aria-current={active ? "true" : undefined}
                    data-testid={`type-${type}`}
                    className={cn(
                      "group block w-full overflow-hidden rounded-lg border-2 text-left transition-colors",
                      active
                        ? "border-primary-600"
                        : "border-border hover:border-primary-300 hover:bg-subtle",
                    )}
                  >
                    <Thumb
                      slide={slides[type]}
                      theme={theme}
                      type={type}
                      layout={layouts[type]}
                      background={backgrounds[type]}
                    />
                    <span className="flex items-center justify-between gap-2 px-2 py-1.5">
                      <span className="truncate font-mono text-xs font-semibold">{type}</span>
                      {customized.has(type) && (
                        <span
                          className="bg-primary-600 size-2 shrink-0 rounded-full"
                          title={t("custom")}
                          data-testid={`type-dot-${type}`}
                        />
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
