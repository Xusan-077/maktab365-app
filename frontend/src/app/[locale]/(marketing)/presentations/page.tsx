import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PresentationsCatalogView } from "@/components/presentations/catalog/PresentationsCatalogView";
import { SectionJsonLd } from "@/components/seo/SectionJsonLd";
import { routing } from "@/lib/i18n/routing";
import { buildMetadata, splitKeywords } from "@/lib/seo/metadata";
import { ROUTES } from "@/lib/utils/routes";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/presentations">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "presentationsCatalog.meta" });
  const tm = await getTranslations({ locale, namespace: "meta" });
  return buildMetadata({
    locale,
    path: ROUTES.presentations,
    title: t("title"),
    description: t("description"),
    keywords: splitKeywords(tm("keywords")),
  });
}

/** Taqdimotlar katalogi: filtrlar URL'da (`?q=&sinf=&fan=`), natijalar mijozda. */
export default async function PresentationsPage({ params }: PageProps<"/[locale]/presentations">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "presentationsCatalog.meta" });
  return (
    <>
      <SectionJsonLd locale={locale} name={t("title")} path={ROUTES.presentations} />
      <Suspense>
        <PresentationsCatalogView />
      </Suspense>
    </>
  );
}
