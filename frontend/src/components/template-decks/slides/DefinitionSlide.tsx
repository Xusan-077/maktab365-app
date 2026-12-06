import { useTranslations } from "next-intl";
import type { SlideOf } from "@/lib/template-decks/schema";
import { useDeckTheme } from "../deck-theme";

export function DefinitionSlide({ slide }: { slide: SlideOf<"definition"> }) {
  const t = useTranslations("templateDecks.slide");
  const { marker: Marker } = useDeckTheme().icons;
  return (
    <div className="td-content td-enter justify-center">
      <p className="td-eyebrow">{t("definition")}</p>
      <div
        className="td-card"
        style={{ padding: "calc(var(--u) * 3) calc(var(--u) * 3.5)", position: "relative" }}
      >
        <Marker
          className="td-deco"
          style={{
            right: "calc(var(--u) * 2)",
            top: "calc(var(--u) * 2)",
            width: "calc(var(--u) * 7)",
          }}
        />
        <h2
          className="td-heading"
          style={{ marginBottom: "calc(var(--u) * 1.6)", maxWidth: "80%" }}
        >
          {slide.term}
        </h2>
        <p className="td-text td-large" style={{ margin: 0 }}>
          {slide.text}
        </p>
      </div>
    </div>
  );
}
