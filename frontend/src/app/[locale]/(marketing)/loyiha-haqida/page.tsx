import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BookOpen, Gamepad2, Library, Presentation, WifiOff } from "lucide-react";
import { hasLocale, useTranslations } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { PageHeader } from "@/components/layout/PageHeader";
import { SectionJsonLd } from "@/components/seo/SectionJsonLd";
import { InfoCard } from "@/components/site/InfoCard";
import { buttonVariants } from "@/components/ui/Button";
import { Reveal } from "@/components/ui/reveal";
import { Section } from "@/components/ui/Section";
import { Link } from "@/lib/i18n/navigation";
import { routing } from "@/lib/i18n/routing";
import { buildMetadata, splitKeywords } from "@/lib/seo/metadata";
import { ROUTES } from "@/lib/utils/routes";

const POINT_KEYS = ["free", "topics", "roles", "languages"] as const;
const OFFER = [
  { key: "books", icon: BookOpen },
  { key: "presentations", icon: Presentation },
  { key: "games", icon: Gamepad2 },
  { key: "library", icon: Library },
  { key: "offline", icon: WifiOff },
] as const;
const AUDIENCE_KEYS = ["student", "teacher", "parent"] as const;
const PRINCIPLE_KEYS = ["noAds", "privacy", "quality", "access"] as const;

const sectionTight = "py-8 lg:py-12";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/loyiha-haqida">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "aboutPage" });
  const tm = await getTranslations({ locale, namespace: "meta" });
  return buildMetadata({
    locale,
    path: ROUTES.about,
    title: t("title"),
    description: t("lead"),
    keywords: splitKeywords(tm("keywords")),
  });
}

function AboutContent() {
  const t = useTranslations("aboutPage");
  const tb = useTranslations("breadcrumb");
  return (
    <>
      <Reveal
        immediate
        className="max-w-site mx-auto flex w-full flex-col gap-8 px-4 pt-12 sm:px-8 lg:pt-20"
      >
        <Breadcrumbs items={[{ label: tb("home"), href: ROUTES.home }, { label: t("title") }]} />
        <PageHeader title={t("title")} description={t("lead")} />
      </Reveal>

      <Section id="points" title={t("pointsTitle")} className={sectionTight}>
        <div className="grid gap-4 sm:grid-cols-2">
          {POINT_KEYS.map((key, index) => (
            <Reveal key={key} index={index} className="h-full min-w-0">
              <InfoCard title={t(`points.${key}.title`)} text={t(`points.${key}.text`)} />
            </Reveal>
          ))}
        </div>
      </Section>

      <Section
        id="offer"
        title={t("offerTitle")}
        description={t("offerLead")}
        className={sectionTight}
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {OFFER.map(({ key, icon }, index) => (
            <Reveal key={key} index={index} className="h-full min-w-0">
              <InfoCard icon={icon} title={t(`offer.${key}.title`)} text={t(`offer.${key}.text`)} />
            </Reveal>
          ))}
        </div>
      </Section>

      <Section id="audience" title={t("audienceTitle")} className={sectionTight}>
        <div className="grid gap-4 md:grid-cols-3">
          {AUDIENCE_KEYS.map((key, index) => (
            <Reveal key={key} index={index} className="h-full min-w-0">
              <InfoCard title={t(`audience.${key}.title`)} text={t(`audience.${key}.text`)} />
            </Reveal>
          ))}
        </div>
      </Section>

      <Section id="principles" title={t("principlesTitle")} className={sectionTight}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PRINCIPLE_KEYS.map((key, index) => (
            <Reveal key={key} index={index} className="h-full min-w-0">
              <InfoCard title={t(`principles.${key}.title`)} text={t(`principles.${key}.text`)} />
            </Reveal>
          ))}
        </div>
      </Section>

      <Section id="start" title={t("ctaTitle")} description={t("ctaText")} className={sectionTight}>
        <Reveal className="flex flex-wrap gap-3">
          <Link href={ROUTES.textbooks} className={buttonVariants({ size: "lg" })}>
            {t("cta")}
          </Link>
          <Link href={ROUTES.help} className={buttonVariants({ size: "lg", variant: "secondary" })}>
            {t("ctaHelp")}
          </Link>
        </Reveal>
      </Section>
    </>
  );
}

export default async function AboutPage({ params }: PageProps<"/[locale]/loyiha-haqida">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "aboutPage" });
  return (
    <>
      <SectionJsonLd locale={locale} name={t("title")} path={ROUTES.about} />
      <AboutContent />
    </>
  );
}
