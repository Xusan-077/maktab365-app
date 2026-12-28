import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { HomeHero } from "@/components/home/HomeHero";
import { GamesBand } from "@/components/home/GamesBand";
import { HomeSkeleton } from "@/components/home/HomeSkeleton";
import { GroupsSection, LatestSection, TelegramBand } from "@/components/home/HomeSections";
import { wallBooks } from "@/components/home/wall";
import { HERO_BOOK_SLUGS } from "@/lib/hero-covers";
import { StudentSection } from "@/components/home/StudentSection";
import { TeacherSection } from "@/components/home/TeacherSection";
import { JsonLd } from "@/components/pdf/JsonLd";
import { SeasonScene } from "@/components/season/SeasonScene";
import { routing } from "@/lib/i18n/routing";
import { SITE_URL } from "@/lib/i18n/seo";
import { organizationJsonLd, websiteJsonLd } from "@/lib/seo/jsonld";
import { buildMetadata, splitKeywords } from "@/lib/seo/metadata";
import { getAllBooks, getLatestBooks, getSubjects } from "@/lib/pdf-books/server";
import { getSiteSeason } from "@/lib/season/server";
import { ROUTES } from "@/lib/utils/routes";

/**
 * Tillar layout'dagi `generateStaticParams` da. Nuqtali yo'llar (`/wp-login.php`, `/ads.txt`) proxy'dan
 * o'tmay shu yerga til sifatida tushadi: `false` bo'lmasa 404 o'rniga 500 ("static to dynamic") chiqadi.
 */
export const dynamicParams = false;

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "meta" });
  return buildMetadata({
    locale,
    path: ROUTES.home,
    title: t("title"),
    description: t("description"),
    keywords: splitKeywords(t("keywords")),
    absoluteTitle: true,
  });
}

const LATEST_COUNT = 6;

/** Backend javob bermasa sahifa baribir chiziladi: bo'limlar o'z xato/bo'sh holatini ko'rsatadi. */
async function settled<T>(promise: Promise<T>): Promise<T | null> {
  try {
    return await promise;
  } catch {
    return null;
  }
}

/** `params` faqat `<Suspense>` ichidagi `HomeContent` da o'qiladi (App Shell bitta tilga bog'lanmasin). */
export default function HomePage({ params }: PageProps<"/[locale]">) {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <HomeContent params={params} />
    </Suspense>
  );
}

async function HomeContent({ params }: Pick<PageProps<"/[locale]">, "params">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const [books, subjects, allBooks, { season, effects }] = await Promise.all([
    settled(getLatestBooks(LATEST_COUNT)),
    settled(getSubjects()),
    settled(getAllBooks()),
    getSiteSeason(),
  ]);
  const tm = await getTranslations({ locale, namespace: "meta" });
  const brand = await getTranslations({ locale, namespace: "brand" });

  return (
    <>
      <JsonLd data={organizationJsonLd(SITE_URL, brand("name"), tm("description"))} />
      <JsonLd data={websiteJsonLd(SITE_URL, locale, brand("name"))} />
      <div className="relative">
        <SeasonScene season={season} effects={effects} />
        <HomeHero
          bookCount={allBooks?.length ?? null}
          books={wallBooks(allBooks ?? [], HERO_BOOK_SLUGS)}
        />
      </div>
      <GamesBand />
      <StudentSection />
      <TeacherSection />
      <GroupsSection subjects={subjects} />
      <LatestSection books={books} />
      <TelegramBand />
    </>
  );
}
