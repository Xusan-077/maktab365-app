import type { DeckSlide } from "@/lib/template-decks/schema";
import type { DeckTemplate } from "@/presentation-templates/types";
import { DeckSlideView } from "./DeckSlideView";
import { DeckStage } from "./DeckStage";

/**
 * Slayd miniaturasi (kartalar, ro'yxat): o'sha renderer, o'lcham konteynerdan keladi, shuning
 * uchun kengligi bergan quti yetarli. Bosib/fokuslab bo'lmaydi (`inert`).
 */
export function DeckThumbnail({
  slide,
  template,
  topic,
}: {
  slide: DeckSlide;
  template: DeckTemplate;
  topic?: string;
}) {
  return (
    <div inert aria-hidden="true" className="pointer-events-none select-none">
      <DeckStage theme={template.theme} variant={slide.type === "title" ? "cover" : "content"}>
        <DeckSlideView page={{ slideIndex: 0, slide, part: null, offset: 0 }} topic={topic} />
      </DeckStage>
    </div>
  );
}
