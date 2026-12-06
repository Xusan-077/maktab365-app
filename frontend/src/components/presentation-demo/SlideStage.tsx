"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { fitScale, STAGE_HEIGHT, STAGE_WIDTH } from "@/lib/presentation-demo/background";

/**
 * Qat'iy 1920×1080 sahna. Ichki kontent doim shu o'lchamda chiziladi, tashqaridan
 * `transform: scale()` bilan sig'diriladi: `scale = min((w − 2·margin)/1920, (h − 2·margin)/1080)`,
 * bunda w×h — sahna uchun ajratilgan maydon (boshqaruv paneli undan tashqarida). Sahna markazda,
 * atrofida bo'sh joy bor. O'lchanmaguncha (birinchi paint) sahna ko'rinmaydi.
 */
export function SlideStage({
  children,
  label,
  margin = 24,
}: {
  children: ReactNode;
  label?: string;
  margin?: number;
}) {
  const outerRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });

  useLayoutEffect(() => {
    const element = outerRef.current;
    if (!element) return;
    const measure = () => {
      const rect = element.getBoundingClientRect();
      setBox({ width: rect.width, height: rect.height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const scale = fitScale(box.width, box.height, margin);
  const width = STAGE_WIDTH * scale;
  const height = STAGE_HEIGHT * scale;

  return (
    <div ref={outerRef} className="relative size-full overflow-hidden" data-testid="slide-area">
      <div
        className="absolute overflow-hidden outline-1 outline-(--pd-frame-line)"
        style={{
          width,
          height,
          left: (box.width - width) / 2,
          top: (box.height - height) / 2,
          visibility: scale > 0 ? "visible" : "hidden",
        }}
        data-testid="slide-box"
      >
        <div
          role="group"
          aria-roledescription="slide"
          aria-label={label}
          data-testid="slide-stage"
          className="relative origin-top-left overflow-hidden bg-(--pd-bg) text-(--pd-ink)"
          style={{ width: STAGE_WIDTH, height: STAGE_HEIGHT, transform: `scale(${scale})` }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
