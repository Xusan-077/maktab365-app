import { useTranslations } from "next-intl";
import type { SlideOf } from "@/lib/template-decks/schema";
import type { DeckPage } from "@/lib/template-decks/split";
import { ListSlide } from "./ListSlide";

export function SummarySlide({ slide, page }: { slide: SlideOf<"summary">; page: DeckPage }) {
  const t = useTranslations("templateDecks.slide");
  return <ListSlide heading={t("summary")} items={slide.items} page={page} />;
}
