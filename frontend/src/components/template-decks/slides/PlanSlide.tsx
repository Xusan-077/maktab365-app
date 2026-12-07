import { useTranslations } from "next-intl";
import type { SlideOf } from "@/lib/template-decks/schema";
import type { DeckPage } from "@/lib/template-decks/split";
import { ListSlide } from "./ListSlide";

export function PlanSlide({ slide, page }: { slide: SlideOf<"plan">; page: DeckPage }) {
  const t = useTranslations("templateDecks.slide");
  return <ListSlide heading={t("plan")} items={slide.items} page={page} />;
}
