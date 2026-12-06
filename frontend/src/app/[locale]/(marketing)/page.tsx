import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ContinueSection } from "@/components/home/ContinueSection";
import { HomeHero } from "@/components/home/HomeHero";
import { HomeOffer } from "@/components/home/HomeOffer";
import { HomeSkeleton } from "@/components/home/HomeSkeleton";
import { PresentationsSection } from "@/components/home/PresentationsSection";
import { DemoDecksSection } from "@/components/presentation-demo/DemoDecksSection";
import {
  GradesSection,
  GroupsSection,
  LatestSection,
  TelegramBand,
} from "@/components/home/HomeSections";
import { JsonLd } from "@/components/pdf/JsonLd";
import { routing } from "@/lib/i18n/routing";
import { SITE_URL } from "@/lib/i18n/seo";
import { organizationJsonLd, websiteJsonLd } from "@/lib/seo/jsonld";
import { buildMetadata, splitKeywords } from "@/lib/seo/metadata";
import { countBooksByGrade } from "@/lib/pdf/grade-groups";
import { getAllBooks, getLatestBooks, getSubjects } from "@/lib/pdf-books/server";
import { isDemoEnabled, listDemoDecks } from "@/lib/presentation-demo/decks";
import { getFeaturedPresentations } from "@/lib/presentations/server";
import { ROUTES } from "@/lib/utils/routes";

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

/** Ro'yxatga 6 ta; "nima qilsa bo'ladi" paneli muqovasi borlarini birinchi tanlaydi, shuning uchun ko'proq olinadi. */
const LATEST_COUNT = 6;
const POOL_COUNT = 12;
const PRESENTATIONS_COUNT = 3;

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

  const [books, subjects, allBooks, presentations] = await Promise.all([
    settled(getLatestBooks(POOL_COUNT)),
    settled(getSubjects()),
    settled(getAllBooks()),
    settled(getFeaturedPresentations(PRESENTATIONS_COUNT)),
  ]);
  const gradeCounts = allBooks ? countBooksByGrade(allBooks) : null;
  // Demo taqdimotlar (faqat lokal) birinchi; jami PRESENTATIONS_COUNT tadan oshmaydi.
  const demoDecks = isDemoEnabled() ? listDemoDecks().slice(0, PRESENTATIONS_COUNT) : [];
  const tm = await getTranslations({ locale, namespace: "meta" });
  const brand = await getTranslations({ locale, namespace: "brand" });

  return (
    <>
      <JsonLd data={organizationJsonLd(SITE_URL, brand("name"), tm("description"))} />
      <JsonLd data={websiteJsonLd(SITE_URL, locale, brand("name"))} />
      <HomeHero />
      {/* O'qishni boshlagan foydalanuvchiga: hero'dan keyin darhol. Bo'lmasa bo'sh va yashirin. */}
      <div className="max-w-site mx-auto w-full px-4 pt-8 empty:hidden sm:px-8 sm:pt-12">
        <ContinueSection />
      </div>
      <div className="home-reveal-children max-w-site mx-auto flex w-full flex-col gap-16 px-4 pt-12 pb-20 sm:gap-[5.5rem] sm:px-8 sm:pt-[4.5rem] sm:pb-24">
        <HomeOffer books={books ?? []} bookCount={allBooks?.length ?? null} />
        <GradesSection gradeCounts={gradeCounts} />
        <PresentationsSection
          items={presentations?.slice(0, PRESENTATIONS_COUNT - demoDecks.length) ?? null}
          demos={demoDecks.length ? <DemoDecksSection decks={demoDecks} /> : undefined}
        />
        <GroupsSection subjects={subjects} />
        <LatestSection books={books?.slice(0, LATEST_COUNT) ?? null} />
        <TelegramBand />
      </div>
    </>
  );
}
