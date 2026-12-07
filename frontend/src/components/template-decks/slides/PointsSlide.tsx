import type { SlideOf } from "@/lib/template-decks/schema";
import type { DeckPage } from "@/lib/template-decks/split";
import { ListSlide } from "./ListSlide";

export function PointsSlide({ slide, page }: { slide: SlideOf<"points">; page: DeckPage }) {
  return <ListSlide heading={slide.title} items={slide.items} page={page} />;
}
