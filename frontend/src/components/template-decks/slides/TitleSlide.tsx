import type { SlideOf } from "@/lib/template-decks/schema";
import { useDeckTheme } from "../deck-theme";

export function TitleSlide({ slide, topic }: { slide: SlideOf<"title">; topic?: string }) {
  const { icons } = useDeckTheme();
  const { hero: Hero, accent: Accent } = icons;
  return (
    <div className="td-content td-enter justify-center text-white">
      <Hero
        className="td-deco"
        style={{
          right: "calc(var(--u) * 4)",
          top: "calc(var(--u) * 3)",
          width: "calc(var(--u) * 22)",
          color: "#fff",
          opacity: 0.22,
        }}
      />
      <Accent
        className="td-deco"
        style={{
          left: "calc(var(--u) * 4)",
          bottom: "calc(var(--u) * 3)",
          width: "calc(var(--u) * 14)",
          color: "#fff",
          opacity: 0.2,
        }}
      />
      <h2 className="td-cover-title td-text" style={{ maxWidth: "75%" }}>
        {slide.title}
      </h2>
      {slide.subtitle && (
        <p className="td-large td-text" style={{ margin: 0, opacity: 0.92, maxWidth: "75%" }}>
          {slide.subtitle}
        </p>
      )}
      {topic && slide.title !== topic && (
        <p className="td-small" style={{ margin: 0, color: "inherit", opacity: 0.8 }}>
          {topic}
        </p>
      )}
    </div>
  );
}
