import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, useTranslations } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import {
  Check,
  FileText,
  MessageSquare,
  Send,
  ShieldCheck,
  WifiOff,
  CircleHelp,
} from "lucide-react";
import { FaqSection } from "@/components/home/FaqSection";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { PageHeader } from "@/components/layout/PageHeader";
import { SectionJsonLd } from "@/components/seo/SectionJsonLd";
import { InfoCard } from "@/components/site/InfoCard";
import { SupportForm } from "@/components/support/SupportForm";
import { Reveal } from "@/components/ui/reveal";
import { Section } from "@/components/ui/Section";
import { TELEGRAM_BOT_USERNAME } from "@/lib/auth/config";
import { routing } from "@/lib/i18n/routing";
import { buildMetadata, splitKeywords } from "@/lib/seo/metadata";
import { ROUTES } from "@/lib/utils/routes";

const POINT_KEYS = ["reply", "privacy", "details"] as const;
const telegramHref = TELEGRAM_BOT_USERNAME ? `https://t.me/${TELEGRAM_BOT_USERNAME}` : null;

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/yordam">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "helpPage" });
  const tm = await getTranslations({ locale, namespace: "meta" });
  return buildMetadata({
    locale,
    path: ROUTES.help,
    title: t("title"),
    description: t("lead"),
    keywords: splitKeywords(tm("keywords")),
  });
}

function HelpContent() {
  const t = useTranslations("helpPage");
  const tb = useTranslations("breadcrumb");
  const tf = useTranslations("site.footer");

  const quick = [
    { key: "faq", icon: CircleHelp, href: "#faq" },
    { key: "contact", icon: MessageSquare, href: "#contact" },
    { key: "offline", icon: WifiOff, href: ROUTES.offline },
    ...(telegramHref ? [{ key: "telegram", icon: Send, href: telegramHref }] : []),
  ] as const;
  const docs = [
    { key: "terms", icon: FileText, href: ROUTES.terms },
    { key: "privacy", icon: ShieldCheck, href: ROUTES.privacy },
  ] as const;

  return (
    <>
      <Reveal
        immediate
        className="max-w-site mx-auto flex w-full flex-col gap-8 px-4 pt-12 sm:px-8 lg:pt-20"
      >
        <Breadcrumbs items={[{ label: tb("home"), href: ROUTES.home }, { label: t("title") }]} />
        <PageHeader title={t("title")} description={t("lead")} />
      </Reveal>

      <Section id="quick" title={t("quickTitle")} className="py-8 lg:py-12">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {quick.map(({ key, icon, href }, index) => (
            <Reveal key={key} index={index} className="h-full min-w-0">
              <InfoCard
                icon={icon}
                href={href}
                title={t(`quick.${key}.title`)}
                text={t(`quick.${key}.text`)}
              />
            </Reveal>
          ))}
        </div>
      </Section>

      <FaqSection />

      <section
        id="contact"
        aria-labelledby="contact-title"
        className="max-w-site mx-auto w-full px-4 py-8 sm:px-8 lg:py-12"
      >
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-16">
          <Reveal className="flex flex-col gap-5">
            <div className="flex flex-col gap-3">
              <h2
                id="contact-title"
                className="text-3xl font-medium tracking-tight text-balance sm:text-4xl"
              >
                {t("contactTitle")}
              </h2>
              <p className="text-muted text-sm sm:text-base">{t("contactLead")}</p>
            </div>
            <ul className="text-muted flex flex-col gap-3 text-sm">
              {POINT_KEYS.map((key) => (
                <li key={key} className="flex items-start gap-3">
                  <Check className="text-primary-600 mt-0.5 size-4 shrink-0" aria-hidden />
                  {t(`contactPoints.${key}`)}
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal index={1} className="min-w-0">
            <div className="border-border bg-surface rounded-2xl border p-5 shadow-[0_24px_64px_-24px_rgb(0_0_0/0.18)] sm:p-8 dark:shadow-none">
              <SupportForm idPrefix="contact" />
            </div>
          </Reveal>
        </div>
      </section>

      <Section
        id="documents"
        title={t("legalTitle")}
        description={t("legalText")}
        className="py-8 lg:py-12"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {docs.map(({ key, icon, href }, index) => (
            <Reveal key={key} index={index} className="h-full min-w-0">
              <InfoCard icon={icon} href={href} title={tf(key)} text={t(`docs.${key}`)} />
            </Reveal>
          ))}
        </div>
      </Section>
    </>
  );
}

export default async function HelpPage({ params }: PageProps<"/[locale]/yordam">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "helpPage" });
  return (
    <>
      <SectionJsonLd locale={locale} name={t("title")} path={ROUTES.help} />
      <HelpContent />
    </>
  );
}
