import type { SlideOf } from "@/lib/template-decks/schema";
import { SlideHeading } from "./parts";

export function FactsSlide({ slide }: { slide: SlideOf<"facts"> }) {
  // 1 ta — to'liq kenglik, 2 va 4 ta — 2 ustun, 3 ta — 3 ustun (tor ekranda 1-2 ustun).
  const columns = slide.stats.length === 1 ? 1 : slide.stats.length === 3 ? 3 : 2;
  return (
    <div className="td-content td-enter">
      <SlideHeading part={null}>{slide.title}</SlideHeading>
      <ul
        className="td-list"
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
          alignContent: "center",
          gap: "calc(var(--u) * 2)",
        }}
      >
        {slide.stats.map((stat, index) => (
          <li
            key={index}
            className="td-card"
            style={{
              padding: "calc(var(--u) * 2) calc(var(--u) * 2.2)",
              display: "flex",
              flexDirection: "column",
              gap: "calc(var(--u) * 0.6)",
            }}
          >
            <span className="td-fact-value">{stat.value}</span>
            <span className="td-text td-small" style={{ color: "var(--td-ink)" }}>
              {stat.label}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
