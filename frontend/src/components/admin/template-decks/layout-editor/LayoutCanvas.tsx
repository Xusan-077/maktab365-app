"use client";

import { useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Rnd } from "react-rnd";
import { useTranslations } from "next-intl";
import type { SlideBackgrounds } from "@/lib/presentations/slide-renderer/background";
import { SlideRenderer } from "@/components/presentations/slide-renderer/SlideRenderer";
import {
  clampBox,
  ELEMENT_DEFS,
  round,
  snapAxis,
  type ElementLayout,
  type SlideLayouts,
} from "@/lib/presentations/slide-renderer/layout";
import type { AnySlide } from "@/lib/presentations/slide-renderer/slides";
import type { ResolvedTheme } from "@/lib/presentations/slide-renderer/theme";
import { STAGE_HEIGHT, STAGE_WIDTH } from "@/lib/presentations/stage";
import { cn } from "@/lib/utils/cn";
import { elementLabel } from "./labels";

type Box = Pick<ElementLayout, "x" | "y" | "w" | "h">;

const HANDLE_PX = 20; // ekranda, masshtabdan qat'i nazar
const KEY_STEP = 1; // foiz
const FINE_STEP = 0.1;

/**
 * Muharrir sahnasi: foydalanuvchi ko'radigan `SlideRenderer` shu maket bilan chiziladi, ustiga
 * `react-rnd` qutilari qo'yiladi (sudrash/o'lcham; sahna masshtabi `scale` ga moslanadi). Chetlar
 * va markazga yopishish (snap) chiziqlar bilan; tanlov belgisi nom va o'lchamni ko'rsatadi;
 * ixtiyoriy to'r va xavfsiz hudud qatlami; tanlangan elementni strelkalar 1% siljitadi.
 */
export function LayoutCanvas({
  slide,
  theme,
  type,
  layouts,
  backgrounds,
  selected,
  onSelect,
  onBox,
  showGrid,
  showSafe,
  safeArea,
  hovered,
  onHover,
}: {
  slide: AnySlide;
  theme: ResolvedTheme;
  type: string;
  /** To'liq (standart bilan birlashgan) maket: `{[type]: {...}}`. */
  layouts: SlideLayouts;
  backgrounds?: SlideBackgrounds;
  selected: string | null;
  onSelect: (key: string | null) => void;
  onBox: (key: string, box: Box, coalesce?: string) => void;
  showGrid: boolean;
  showSafe: boolean;
  safeArea: { left: number; top: number; right: number; bottom: number };
  hovered: string | null;
  onHover: (key: string | null) => void;
}) {
  const t = useTranslations("slideRenderer.layout");
  const [guides, setGuides] = useState<{ x: number | null; y: number | null }>({
    x: null,
    y: null,
  });
  const wrapper = useRef<HTMLDivElement>(null);
  const defs = ELEMENT_DEFS[type] ?? [];
  const current = layouts[type] ?? {};

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") return onSelect(null);
    if (!selected || !current[selected]) return;
    const step = event.shiftKey ? FINE_STEP : KEY_STEP;
    const delta: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const move = delta[event.key];
    if (!move) return;
    event.preventDefault();
    const box = current[selected];
    onBox(
      selected,
      clampBox({ x: round(box.x + move[0]), y: round(box.y + move[1]), w: box.w, h: box.h }),
      `key:${selected}`,
    );
  };

  const overlay = (scale: number) => {
    const px = (value: number) => value / scale; // ekran pikseli → sahna pikseli
    const line: CSSProperties = { backgroundColor: "var(--color-primary-600)", opacity: 0.35 };
    return (
      <div className="absolute inset-0" data-testid="layout-overlay">
        {showSafe && (
          <div
            className="pointer-events-none absolute"
            style={{
              left: `${safeArea.left}%`,
              top: `${safeArea.top}%`,
              right: `${safeArea.right}%`,
              bottom: `${safeArea.bottom}%`,
              outline: `${px(1.5)}px dashed var(--color-primary-600)`,
              opacity: 0.6,
            }}
            data-testid="safe-area-overlay"
          />
        )}
        {showGrid &&
          [100 / 3, 50, 200 / 3].flatMap((at) => [
            <div
              key={`v${at}`}
              className="pointer-events-none absolute top-0 bottom-0"
              style={{ ...line, left: `${at}%`, width: px(1) }}
            />,
            <div
              key={`h${at}`}
              className="pointer-events-none absolute right-0 left-0"
              style={{ ...line, top: `${at}%`, height: px(1) }}
            />,
          ])}
        {guides.x !== null && (
          <div
            className="bg-danger pointer-events-none absolute top-0 bottom-0 z-10"
            style={{ left: `${guides.x}%`, width: px(2) }}
          />
        )}
        {guides.y !== null && (
          <div
            className="bg-danger pointer-events-none absolute right-0 left-0 z-10"
            style={{ top: `${guides.y}%`, height: px(2) }}
          />
        )}
        {defs.map((def) => {
          const layout = current[def.key];
          const active = selected === def.key;
          const hot = hovered === def.key;
          const handle = px(HANDLE_PX);
          const corner = (extra: object) => ({
            width: handle,
            height: handle,
            background: "var(--color-surface)",
            border: `${px(2.5)}px solid var(--color-primary-600)`,
            borderRadius: handle / 3,
            ...extra,
          });
          const below = layout.y < 7;
          return (
            <Rnd
              key={def.key}
              scale={scale}
              bounds="parent"
              size={{
                width: (layout.w / 100) * STAGE_WIDTH,
                height: (layout.h / 100) * STAGE_HEIGHT,
              }}
              position={{ x: (layout.x / 100) * STAGE_WIDTH, y: (layout.y / 100) * STAGE_HEIGHT }}
              minWidth={STAGE_WIDTH / 100}
              minHeight={STAGE_HEIGHT / 100}
              enableResizing={active}
              resizeHandleStyles={{
                topLeft: corner({ left: -handle / 2, top: -handle / 2 }),
                topRight: corner({ right: -handle / 2, top: -handle / 2 }),
                bottomLeft: corner({ left: -handle / 2, bottom: -handle / 2 }),
                bottomRight: corner({ right: -handle / 2, bottom: -handle / 2 }),
              }}
              style={{
                touchAction: "none",
                zIndex: active ? 3 : 2,
                outline: `${px(active ? 2.5 : 1.5)}px ${active ? "solid" : "dashed"} ${
                  active
                    ? "var(--color-primary-600)"
                    : "color-mix(in srgb, var(--color-primary-600) 45%, transparent)"
                }`,
                backgroundColor: active
                  ? "color-mix(in srgb, var(--color-primary-600) 8%, transparent)"
                  : hot
                    ? "color-mix(in srgb, var(--color-primary-600) 6%, transparent)"
                    : undefined,
                opacity: layout.visible ? 1 : 0.55,
                cursor: "move",
              }}
              className="transition-[background-color] duration-150"
              data-testid={`box-${def.key}`}
              onMouseEnter={() => onHover(def.key)}
              onMouseLeave={() => onHover(null)}
              onDragStart={() => {
                onSelect(def.key);
                wrapper.current?.focus({ preventScroll: true });
              }}
              onResizeStart={() => onSelect(def.key)}
              onDrag={(_event, data) => {
                const x = (data.x / STAGE_WIDTH) * 100;
                const y = (data.y / STAGE_HEIGHT) * 100;
                const snapX = snapAxis(x, layout.w);
                const snapY = snapAxis(y, layout.h);
                setGuides({ x: snapX?.line ?? null, y: snapY?.line ?? null });
                onBox(
                  def.key,
                  clampBox({
                    x: round(snapX?.start ?? x),
                    y: round(snapY?.start ?? y),
                    w: layout.w,
                    h: layout.h,
                  }),
                  `drag:${def.key}`,
                );
              }}
              onDragStop={() => setGuides({ x: null, y: null })}
              onResize={(_event, _dir, ref, _delta, position) => {
                onBox(
                  def.key,
                  clampBox({
                    x: round((position.x / STAGE_WIDTH) * 100),
                    y: round((position.y / STAGE_HEIGHT) * 100),
                    w: round((ref.offsetWidth / STAGE_WIDTH) * 100),
                    h: round((ref.offsetHeight / STAGE_HEIGHT) * 100),
                  }),
                  `resize:${def.key}`,
                );
              }}
            >
              <span className="sr-only">{elementLabel(t, def)}</span>
              {active && (
                <span
                  className="bg-primary-600 pointer-events-none absolute left-0 flex items-center gap-2 rounded-md font-semibold whitespace-nowrap text-white"
                  style={{
                    [below ? "top" : "bottom"]: "100%",
                    [below ? "marginTop" : "marginBottom"]: px(8),
                    fontSize: px(12.5),
                    padding: `${px(3)}px ${px(8)}px`,
                    lineHeight: 1.3,
                  }}
                  data-testid="selection-chip"
                >
                  {elementLabel(t, def)}
                  <span className="font-normal tabular-nums opacity-85">
                    {round(layout.x, 1)}, {round(layout.y, 1)} · {round(layout.w, 1)}×
                    {round(layout.h, 1)}
                  </span>
                </span>
              )}
            </Rnd>
          );
        })}
      </div>
    );
  };

  return (
    <div
      ref={wrapper}
      tabIndex={0}
      role="group"
      aria-label={t("canvasLabel")}
      onKeyDown={onKeyDown}
      className={cn("focus-visible:ring-ring w-full rounded-xl outline-none focus-visible:ring-2")}
      style={{ maxWidth: "min(100%, calc((100dvh - 17rem) * 16 / 9))" }}
      data-testid="layout-canvas"
    >
      <SlideRenderer
        slide={slide}
        theme={theme}
        layouts={layouts}
        backgrounds={backgrounds}
        placeholders
        overlay={overlay}
        className="rounded-md shadow-xl ring-1 ring-black/10"
      />
    </div>
  );
}
