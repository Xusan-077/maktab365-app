import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { DeckCatalogView } from "@/components/template-decks/catalog/DeckCatalogView";
import { routing } from "@/lib/i18n/routing";
import { buildMetadata, splitKeywords } from "@/lib/seo/metadata";
import { ROUTES } from "@/lib/utils/routes";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/taqdimot">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "templateDecks.catalog" });
  const tm = await getTranslations({ locale, namespace: "meta" });
  return buildMetadata({
    locale,
    path: ROUTES.decks,
    title: t("metaTitle"),
    description: t("metaDescription"),
    keywords: splitKeywords(tm("keywords")),
  });
}

/** Taqdimotlar katalogi (JSON shablonli va PDF): filtrlar URL'da (`?q=&sinf=&fan=`). */
export default async function DecksPage({ params }: PageProps<"/[locale]/taqdimot">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return (
    <Suspense>
      <DeckCatalogView />
    </Suspense>
  );
}
