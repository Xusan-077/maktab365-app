import type { DeckPage } from "@/lib/template-decks/split";
import { DefinitionSlide } from "./slides/DefinitionSlide";
import { FactsSlide } from "./slides/FactsSlide";
import { PlanSlide } from "./slides/PlanSlide";
import { PointsSlide } from "./slides/PointsSlide";
import { QuizSlide } from "./slides/QuizSlide";
import { SummarySlide } from "./slides/SummarySlide";
import { TableSlide } from "./slides/TableSlide";
import { TitleSlide } from "./slides/TitleSlide";

/** Sahifa → slayd turiga mos komponent (`never` bilan to'liq tekshiriladi). */
export function DeckSlideView({ page, topic }: { page: DeckPage; topic?: string }) {
  const { slide } = page;
  switch (slide.type) {
    case "title":
      return <TitleSlide slide={slide} topic={topic} />;
    case "plan":
      return <PlanSlide slide={slide} page={page} />;
    case "definition":
      return <DefinitionSlide slide={slide} />;
    case "points":
      return <PointsSlide slide={slide} page={page} />;
    case "facts":
      return <FactsSlide slide={slide} />;
    case "table":
      return <TableSlide slide={slide} page={page} />;
    case "quiz":
      return <QuizSlide slide={slide} />;
    case "summary":
      return <SummarySlide slide={slide} page={page} />;
    default: {
      const exhaustive: never = slide;
      return exhaustive;
    }
  }
}
