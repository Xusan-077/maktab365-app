"use client";

import { deckPhoto } from "@/lib/presentation-demo/collage";
import { getTheme, themeStyle } from "@/lib/presentation-demo/theme";
import type { Deck } from "@/lib/presentation-demo/types";
import { SlideBackground } from "./backgrounds/SlideBackground";
import { COLLAGE_FONT_VARIABLES } from "./collage-fonts";
import { SlideRenderer } from "./SlideRenderer";
import { SlideStage } from "./SlideStage";

/** Taqdimotning birinchi slaydi — kichraytirilgan, harakatsiz (katalog kartasi muqovasi). */
export function SlideThumbnail({ deck }: { deck: Deck }) {
  const entry = deck.slides[0];
  if (!entry) return null;
  const layout = entry.status === "ok" ? entry.slide.layout : entry.layout;
  return (
    <div
      className={`${COLLAGE_FONT_VARIABLES} pointer-events-none size-full`}
      style={{ ...themeStyle(getTheme(deck.theme)), fontFamily: "var(--pd-font-body)" }}
      aria-hidden
      inert
    >
      <SlideStage margin={0}>
        <SlideBackground theme={deck.theme} layout={layout} still photo={deckPhoto(deck)} />
        <SlideRenderer entry={entry} />
      </SlideStage>
    </div>
  );
}
