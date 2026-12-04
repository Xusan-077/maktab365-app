import type { ProgressSummary } from "@/lib/presentations/progress";
import type { Slide } from "@/lib/presentations/types";
import { BulletsSlide } from "./slides/BulletsSlide";
import { CompareSlide } from "./slides/CompareSlide";
import { FlipcardsSlide } from "./slides/FlipcardsSlide";
import { FormulaLabSlide } from "./slides/FormulaLabSlide";
import { GlossarySlide } from "./slides/GlossarySlide";
import { GoodbyeSlide } from "./slides/GoodbyeSlide";
import { GraphSlide } from "./slides/GraphSlide";
import { HotspotsSlide } from "./slides/HotspotsSlide";
import { ImageSlide } from "./slides/ImageSlide";
import { MatchSlide } from "./slides/MatchSlide";
import { QuizSlide } from "./slides/QuizSlide";
import { RecapSlide } from "./slides/RecapSlide";
import { StepsSlide } from "./slides/StepsSlide";
import { TimelineSlide } from "./slides/TimelineSlide";
import { TitleSlide } from "./slides/TitleSlide";

export interface DeckSlideProps {
  slide: Slide;
  /** Quiz yakunlanganda (jarayonga yoziladi). */
  onQuizScore?: (slideId: string, score: number, total: number) => void;
  /** Xayrlashuv slaydida ko'rsatiladi. */
  summary?: ProgressSummary;
}

/** Slayd turi → komponent (15 tur; yangi tur qo'shilsa TypeScript shu yerda xato beradi). */
export function DeckSlide({ slide, onQuizScore, summary }: DeckSlideProps) {
  switch (slide.type) {
    case "title":
      return <TitleSlide slide={slide} />;
    case "bullets":
      return <BulletsSlide slide={slide} />;
    case "glossary":
      return <GlossarySlide slide={slide} />;
    case "steps":
      return <StepsSlide slide={slide} />;
    case "quiz":
      return (
        <QuizSlide
          slide={slide}
          onScore={onQuizScore && ((score, total) => onQuizScore(slide.id, score, total))}
        />
      );
    case "recap":
      return <RecapSlide slide={slide} />;
    case "goodbye":
      return <GoodbyeSlide slide={slide} summary={summary} />;
    case "image":
      return <ImageSlide slide={slide} />;
    case "compare":
      return <CompareSlide slide={slide} />;
    case "graph":
      return <GraphSlide slide={slide} />;
    case "formulaLab":
      return <FormulaLabSlide slide={slide} />;
    case "hotspots":
      return <HotspotsSlide slide={slide} />;
    case "timeline":
      return <TimelineSlide slide={slide} />;
    case "flipcards":
      return <FlipcardsSlide slide={slide} />;
    case "match":
      return <MatchSlide slide={slide} />;
    default: {
      const unknown: never = slide;
      void unknown;
      return null;
    }
  }
}
