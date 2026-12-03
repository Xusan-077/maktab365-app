/** Prezentatsiya tiplari — `backend/openapi.yaml` dan generatsiya qilingan sxemalar aliaslari. */

import type { components } from "@/lib/api/schema";

type Schemas = components["schemas"];

export type Presentation = Schemas["Presentation"];
export type PresentationProgress = Schemas["PresentationProgress"];
export type PresentationProgressWrite = Schemas["PresentationProgressWriteRequest"];
export type PresentationTheme = Schemas["PresentationThemeEnum"];

export type Slide = Schemas["PresentationSlides"][number];
export type SlideType = Slide["type"];
export type SlideOf<T extends SlideType> = Extract<Slide, { type: T }>;

export type TitleSlideData = Schemas["TitleSlide"];
export type BulletsSlideData = Schemas["BulletsSlide"];
export type GlossarySlideData = Schemas["GlossarySlide"];
export type GlossaryItem = Schemas["GlossaryItem"];
export type GlossaryDemo = Schemas["GlossaryDemo"];
export type StepsSlideData = Schemas["StepsSlide"];
export type QuizSlideData = Schemas["QuizSlide"];
export type RecapSlideData = Schemas["RecapSlide"];
export type GoodbyeSlideData = Schemas["GoodbyeSlide"];
export type ImageSlideData = Schemas["ImageSlide"];
export type CompareSlideData = Schemas["CompareSlide"];
export type GraphSlideData = Schemas["GraphSlide"];
export type FormulaLabSlideData = Schemas["FormulaLabSlide"];
export type HotspotsSlideData = Schemas["HotspotsSlide"];
export type HotspotRegion = Schemas["HotspotRegion"];
export type TimelineSlideData = Schemas["TimelineSlide"];
export type FlipcardsSlideData = Schemas["FlipcardsSlide"];
export type MatchSlideData = Schemas["MatchSlide"];
export type Param = Schemas["Param"];

/** Interaktiv turlar (`contracts/fixtures/presentation-rules.json` `interactive_types` bilan bir xil). */
export const INTERACTIVE_SLIDE_TYPES: ReadonlySet<SlideType> = new Set<SlideType>([
  "graph",
  "formulaLab",
  "hotspots",
  "timeline",
  "flipcards",
  "match",
]);
