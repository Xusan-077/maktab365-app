import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CatalogFilterSheet } from "@/components/catalog/CatalogFilterSheet";
import { CatalogFilters } from "@/components/catalog/CatalogFilters";
import { CatalogResults } from "@/components/catalog/CatalogResults";
import { CatalogResultsSkeleton, CatalogSkeleton } from "@/components/catalog/CatalogSkeleton";
import { Reveal } from "@/components/ui/reveal";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { SectionJsonLd } from "@/components/seo/SectionJsonLd";
import { routing } from "@/lib/i18n/routing";
import { buildMetadata, splitKeywords } from "@/lib/seo/metadata";
import {
  catalogFiltersKey,
  parseCatalogFilters,
  toApiFilters,
  type CatalogFilters as Filters,
} from "@/lib/pdf/catalog-filters";
import { getCatalogPage, getGradeBooks } from "@/lib/pdf-books/server";
import { gradePath, ROUTES } from "@/lib/utils/routes";

type Props = PageProps<"/[locale]/darsliklar">;

/**
 * Filtrlar bo'yicha birorta darslik yo'qmi (`CatalogResults` bilan bir xil keshlangan so'rov).
 * Backend javob bermasa — `false`: vaqtinchalik xato sahifani indeksdan chiqarmasin.
 */
async function isEmptyResult(filters: Filters): Promise<boolean> {
  try {
    return (await getCatalogPage(toApiFilters(filters))).results.length === 0;
  } catch {
    return false;
  }
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const filters = parseCatalogFilters(await searchParams);
  const { grade, q } = filters;
  // Qidiruv natijasi (`?q=`) va bo'sh natija («Darslik topilmadi», masalan `?til=en&tur=daftar` yoki
  // oxirgidan keyingi `?bet=`) indeksga kirmaydi: aks holda Google ularni soft 404 deb belgilaydi.
  const noindex = q || (await isEmptyResult(filters)) ? ("follow" as const) : undefined;
  // `?sinf=9` — sinf sahifasi o'rnidagi kanonik manzil (o'z sarlavhasi bilan); qolgan filtrlar katalogga kanonik.
  if (grade) {
    const [t, tm, books] = await Promise.all([
      getTranslations({ locale, namespace: "pdfBooks.grade.meta" }),
      getTranslations({ locale, namespace: "meta" }),
      // Backend sekin/javobsiz bo'lsa metadata butun sahifani xato oynasiga aylantirmasin.
      getGradeBooks(grade).catch(() => null),
    ]);
    return buildMetadata({
      locale,
      path: gradePath(grade),
      title: t("title", { grade }),
      description: t(books ? "description" : "descriptionShort", {
        grade,
        count: books?.length ?? 0,
      }),
      keywords: splitKeywords(tm("keywords")),
      noindex,
    });
  }
  const t = await getTranslations({ locale, namespace: "catalogPage" });
  const tm = await getTranslations({ locale, namespace: "meta" });
  return buildMetadata({
    locale,
    path: ROUTES.textbooks,
    title: t("metaTitle"),
    description: t("metaDescription"),
    keywords: splitKeywords(tm("keywords")),
    noindex,
  });
}

/**
 * `params` va `searchParams` faqat `<Suspense>` ichidagi `CatalogContent` da o'qiladi (aks holda
 * App Shell bitta URL'ga bog'lanadi). Filtrlar URL'da: natijalar serverda chiqadi, `?bet=2` kabi
 * havolalar indekslanadi.
 */
export default function CatalogPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<CatalogSkeleton />}>
      <CatalogContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function CatalogContent({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const filters = parseCatalogFilters(await searchParams);
  const t = await getTranslations({ locale, namespace: "catalogPage" });
  const tn = await getTranslations({ locale, namespace: "nav" });

  return (
    <div className="max-w-site mx-auto flex w-full flex-col gap-8 px-4 py-12 sm:px-8 lg:py-20">
      <SectionJsonLd locale={locale} name={t("title")} path={ROUTES.textbooks} />
      <Reveal immediate className="flex flex-col gap-3">
        <Breadcrumbs items={[{ label: tn("home"), href: ROUTES.home }, { label: t("title") }]} />
        <h1 className="text-3xl font-medium tracking-tight sm:text-4xl">{t("title")}</h1>
      </Reveal>
      <div className="flex items-start gap-8 lg:gap-12">
        <aside aria-label={t("filters")} className="hidden w-[16.25rem] shrink-0 lg:block">
          <CatalogFilters key={catalogFiltersKey(filters)} filters={filters} />
        </aside>
        <Suspense fallback={<CatalogResultsSkeleton />}>
          <CatalogResults
            filters={filters}
            filterButton={<CatalogFilterSheet filters={filters} />}
          />
        </Suspense>
      </div>
    </div>
  );
}
