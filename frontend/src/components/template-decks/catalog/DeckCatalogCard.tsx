import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { Link } from "@/lib/i18n/navigation";
import type { DeckCard } from "@/lib/template-decks/types";
import { deckPath } from "@/lib/utils/routes";
import type { LocalizedText } from "@/types/i18n";
import { DeckCover } from "../DeckCover";

const localized = (value: unknown, locale: Locale) =>
  value && typeof value === "object" && "uz" in value
    ? getLocalized(value as LocalizedText, locale)
    : "";

export function DeckCatalogCard({ deck }: { deck: DeckCard }) {
  const t = useTranslations("templateDecks");
  const locale = useLocale() as Locale;
  const subject = localized(deck.subject_title, locale) || deck.subject;
  return (
    <Link
      href={deckPath(deck.id)}
      className="border-border bg-surface hover:border-primary-300 focus-visible:outline-primary-600 flex h-full flex-col gap-3 rounded-2xl border p-3 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      <DeckCover deck={deck} />
      <div className="flex flex-1 flex-col gap-1.5 px-1 pb-1">
        <p className="text-muted text-sm font-semibold">
          {subject} · {t("card.grade", { grade: deck.grade })}
        </p>
        <h3 className="text-lg leading-snug font-bold text-balance">{deck.topic}</h3>
        <p className="text-muted mt-auto pt-1 text-sm">
          {t(deck.source === "pdf" ? "card.pages" : "card.slides", { count: deck.slide_count })}
        </p>
      </div>
    </Link>
  );
}

export function DeckCatalogCardSkeleton() {
  return (
    <div className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-3">
      <div className="bg-subtle aspect-video w-full animate-pulse rounded-xl" />
      <div className="bg-subtle h-4 w-2/3 animate-pulse rounded" />
      <div className="bg-subtle h-5 w-full animate-pulse rounded" />
    </div>
  );
}
