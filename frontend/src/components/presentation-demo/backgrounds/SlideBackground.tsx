"use client";

import { bgIntensity, bgTemplate } from "@/lib/presentation-demo/bg-effects";
import type { DemoThemeId } from "@/lib/presentation-demo/theme";
import { CanvasBg } from "./CanvasBg";
import { CollageBg } from "./CollageBg";

/**
 * Slayd foni — fanning o'z yagona shabloni (`bg-effects.ts`): tema bo'yicha tanlanadi. Tarix — qog'oz
 * kollaj (`CollageBg`, `photo` — polaroid surati); qolganlari — canvas, ostida yumshoq chuqurlik qatlami
 * (yorug' burchak + vinyetka).
 */
export function SlideBackground({
  theme,
  layout,
  index = 0,
  still = false,
  photo,
}: {
  theme: DemoThemeId;
  layout: string;
  index?: number;
  still?: boolean;
  photo?: { src: string; caption?: string };
}) {
  const template = bgTemplate(theme);
  if (template === "history-collage") {
    return <CollageBg layout={layout} photo={photo} still={still} />;
  }
  return (
    <>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_60%_at_85%_10%,var(--pd-bg-3),transparent_70%),radial-gradient(ellipse_80%_70%_at_0%_100%,var(--pd-bg-2),transparent_75%)]"
      />
      <CanvasBg template={template} index={index} intensity={bgIntensity(layout)} still={still} />
    </>
  );
}
