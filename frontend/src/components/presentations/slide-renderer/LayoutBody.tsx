"use client";

import {
  ELEMENT_DEFS,
  DOT_WIDTH,
  TIMELINE_TYPES,
  connectors,
  elementParts,
  fontPx,
  resolveSlideLayout,
  roleColor,
  type SlideLayouts,
} from "@/lib/presentations/slide-renderer/layout";
import type { AnySlide } from "@/lib/presentations/slide-renderer/slides";
import { FIT_MIN_PX, FitText } from "./FitText";
import { fontStack } from "./fonts";
import { useKind } from "./parts";

/**
 * Maketli slayd tanasi: har element slayd o'lchamiga nisbatan foizda absolute joylashadi
 * (`slide_layouts`), matn uslubi elementning o'zida. Quti `overflow: hidden`, shrift sig'maguncha
 * kichrayadi (`autoFit`). Admin muharriri va o'quvchi pleeri shu komponentni ishlatadi.
 */
export function LayoutBody({
  slide,
  layouts,
  placeholders = false,
}: {
  slide: AnySlide;
  layouts: SlideLayouts | null | undefined;
  /** Mavzu matni bo'sh elementlarda namuna matn (muharrirda). */
  placeholders?: boolean;
}) {
  const kind = useKind();
  const defs = ELEMENT_DEFS[slide.type] ?? [];
  const resolved = resolveSlideLayout(slide.type, layouts);
  const marks = TIMELINE_TYPES.includes(slide.type)
    ? connectors(
        slide.type,
        defs
          .filter((def) => def.key.startsWith("event_") && resolved[def.key].visible)
          .filter((def) => {
            const { head, text } = elementParts(def, slide, placeholders);
            return head.trim() || text.trim();
          })
          .map((def) => resolved[def.key]),
      )
    : null;

  return (
    <div className="absolute inset-0" data-testid="slide-layout">
      {marks && (
        <svg
          className="pointer-events-none absolute inset-0 size-full"
          viewBox="0 0 100 56.25"
          preserveAspectRatio="none"
          aria-hidden="true"
          data-testid="timeline-connectors"
        >
          {marks.lines.map((line, index) => (
            <line
              key={index}
              x1={line.x1}
              y1={(line.y1 * 56.25) / 100}
              x2={line.x2}
              y2={(line.y2 * 56.25) / 100}
              stroke={kind.colors.accent}
              strokeWidth={0.16}
              strokeLinecap="round"
            />
          ))}
          {marks.dots.map((dot, index) => (
            <circle
              key={index}
              cx={dot.x}
              cy={(dot.y * 56.25) / 100}
              r={DOT_WIDTH / 2}
              fill={kind.colors.accent}
            />
          ))}
        </svg>
      )}
      {defs.map((def) => {
        const layout = resolved[def.key];
        if (!layout.visible) return null;
        const { head, text } = elementParts(def, slide, placeholders);
        if (!head.trim() && !text.trim()) return null;
        const style = layout.style ?? {};
        const family = style.fontFamily
          ? fontStack(style.fontFamily)
          : fontStack(def.font === "heading" ? kind.headingFont : kind.bodyFont);
        const max = fontPx(style.fontSize ?? def.style.fontSize);
        return (
          <div
            key={def.key}
            className="absolute overflow-hidden"
            style={{
              left: `${layout.x}%`,
              top: `${layout.y}%`,
              width: `${layout.w}%`,
              height: `${layout.h}%`,
            }}
            data-element={def.key}
          >
            <FitText
              text={text}
              head={head || undefined}
              headScale={def.card?.headScale}
              max={max}
              min={style.autoFit === false ? max : FIT_MIN_PX}
              align={style.textAlign ?? def.style.textAlign}
              lineHeight={style.lineHeight ?? def.style.lineHeight}
              font={family}
              className="size-full"
              style={{
                fontFamily: family,
                color: style.color ?? roleColor(def.role, kind.colors),
                fontWeight: style.fontWeight ?? def.style.fontWeight,
                fontStyle: style.fontStyle ?? def.style.fontStyle ?? "normal",
              }}
              data-testid={`el-${def.key}`}
            />
          </div>
        );
      })}
    </div>
  );
}
