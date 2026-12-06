"use client";

import type { ComponentType } from "react";
import type { KnownSlide, LayoutId, SlideEntry, SlideOf } from "@/lib/presentation-demo/types";
import { CardsLayout } from "./layouts/CardsLayout";
import { DefinitionLayout } from "./layouts/DefinitionLayout";
import { EndLayout } from "./layouts/EndLayout";
import { ExampleLayout } from "./layouts/ExampleLayout";
import { FormulaLayout } from "./layouts/FormulaLayout";
import { ImageTextLayout } from "./layouts/ImageTextLayout";
import { TitleLayout } from "./layouts/TitleLayout";
import { InvalidLayout, UnknownLayout } from "./layouts/UnknownLayout";

/** Layout registry: `layout` → komponent. Yangi layout — shu yerga va `types.ts` ga. */
export const LAYOUT_REGISTRY: { [L in LayoutId]: ComponentType<{ slide: SlideOf<L> }> } = {
  title: TitleLayout,
  definition: DefinitionLayout,
  formula: FormulaLayout,
  example: ExampleLayout,
  "image-text": ImageTextLayout,
  cards: CardsLayout,
  end: EndLayout,
};

export function SlideRenderer({ entry }: { entry: SlideEntry }) {
  if (entry.status === "unknown") return <UnknownLayout layout={entry.layout} />;
  if (entry.status === "invalid") {
    return <InvalidLayout layout={entry.layout} problems={entry.problems} />;
  }
  const Layout = LAYOUT_REGISTRY[entry.slide.layout] as ComponentType<{ slide: KnownSlide }>;
  return <Layout slide={entry.slide} />;
}
