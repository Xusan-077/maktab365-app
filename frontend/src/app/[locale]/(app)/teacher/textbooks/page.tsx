import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CatalogFilterBar } from "@/components/catalog/CatalogFilterBar";
import { CatalogResults } from "@/components/catalog/CatalogResults";
import { CatalogResultsSkeleton, CatalogSkeleton } from "@/components/catalog/CatalogSkeleton";
import { PageHeader } from "@/components/layout/PageHeader";
import { PAGE_STACK } from "@/components/layout/containers";
import { getLocalized } from "@/lib/i18n/localized";
import { getSubjects } from "@/lib/pdf-books/server";
import { routing } from "@/lib/i18n/routing";
import { parseCatalogFilters } from "@/lib/pdf/catalog-filters";
import { ROUTES } from "@/lib/utils/routes";

type Props = PageProps<"/[locale]/teacher/textbooks">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "catalogPage" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

/** Panel ichidagi darsliklar katalogi: filtrlar URL'da, asosiy sayt katalogiga chiqarmaydi. */
export default function Page({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<CatalogSkeleton />}>
      <Content params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const filters = parseCatalogFilters(await searchParams);
  const t = await getTranslations({ locale, namespace: "catalogPage" });
  const basePath = ROUTES.teacherTextbooks;

  const subjects = (await getSubjects().catch(() => []))
    .map((subject) => ({ value: subject.slug, label: getLocalized(subject.title, locale) }))
    .sort((a, b) => a.label.localeCompare(b.label, locale));

  return (
    <div className={PAGE_STACK}>
      <PageHeader title={t("title")} />
      <CatalogFilterBar filters={filters} basePath={basePath} subjects={subjects} />
      <Suspense fallback={<CatalogResultsSkeleton />}>
        <CatalogResults filters={filters} basePath={basePath} filterButton={null} sortInBar />
      </Suspense>
    </div>
  );
}
