import Image from "next/image";
import {
  ArrowRight,
  BadgeCheck,
  Languages,
  MessageSquareWarning,
  MonitorSmartphone,
  ShieldCheck,
  WifiOff,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/Button";
import { Reveal } from "@/components/ui/reveal";
import { Section } from "@/components/ui/Section";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { ROUTES } from "@/lib/utils/routes";
import { PageHero } from "./PageHero";

/** `screen` — surat izohi (`home.teacher.screens.*`), suratlar bosh sahifadagi bilan bir xil. */
const OFFER = [
  { key: "books", href: ROUTES.textbooks, src: "/home/teacher-book.webp", screen: "catalog" },
  {
    key: "presentations",
    href: ROUTES.presentations,
    src: "/home/teacher-slides.webp",
    screen: "upload",
  },
  { key: "games", href: ROUTES.games, src: "/home/teacher-games.webp", screen: "games" },
] as const;

const AUDIENCE = [
  { key: "student", href: ROUTES.textbooks },
  { key: "teacher", href: ROUTES.games },
  { key: "parent", href: ROUTES.privacy },
] as const;

const FACTS = [
  { key: "free", icon: BadgeCheck },
  { key: "languages", icon: Languages },
  { key: "offline", icon: WifiOff },
  { key: "access", icon: MonitorSmartphone },
  { key: "privacy", icon: ShieldCheck },
  { key: "quality", icon: MessageSquareWarning },
] as const;

const sectionTight = "py-10 lg:py-14";

function TextLink({ href, children }: { href: string; children: string }) {
  return (
    <Link
      href={href}
      className="text-link inline-flex min-h-11 w-fit items-center gap-1.5 text-sm font-semibold hover:underline sm:text-base"
    >
      {children}
      <ArrowRight className="size-4 shrink-0" aria-hidden />
    </Link>
  );
}

/** «Loyiha haqida»: nima bor (haqiqiy ekranlar bilan) → kim uchun → muhim faktlar → boshlash. */
export function AboutContent() {
  const t = useTranslations("aboutPage");
  const ts = useTranslations("home.teacher.screens");
  return (
    <>
      <div className="max-w-site mx-auto w-full px-4 pt-12 sm:px-8 lg:pt-20">
        <PageHero page="about" title={t("title")} lead={t("lead")} />
      </div>

      <Section
        id="offer"
        title={t("offerTitle")}
        description={t("offerLead")}
        className={sectionTight}
      >
        <ul className="flex flex-col gap-14 lg:gap-20">
          {OFFER.map(({ key, href, src, screen }, index) => (
            <li key={key}>
              <Reveal className="grid items-center gap-6 md:grid-cols-2 md:gap-10 lg:gap-16">
                <div
                  className={cn(
                    "border-border shadow-cover relative aspect-[16/10] overflow-hidden rounded-2xl border",
                    index % 2 === 1 && "md:order-last",
                  )}
                >
                  <Image
                    src={src}
                    alt={ts(screen)}
                    fill
                    sizes="(min-width: 1280px) 560px, (min-width: 768px) 50vw, 100vw"
                    className="object-cover"
                  />
                </div>
                <div className="flex flex-col gap-3">
                  <h3 className="text-2xl font-medium tracking-tight text-balance">
                    {t(`offer.${key}.title`)}
                  </h3>
                  <p className="text-muted max-w-prose leading-relaxed">{t(`offer.${key}.text`)}</p>
                  <TextLink href={href}>{t(`offer.${key}.link`)}</TextLink>
                </div>
              </Reveal>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="audience" title={t("audienceTitle")} className={sectionTight}>
        <ul className="divide-border border-border divide-y border-y">
          {AUDIENCE.map(({ key, href }) => (
            <li
              key={key}
              className="grid gap-x-10 gap-y-2 py-6 lg:grid-cols-[12rem_1fr_auto] lg:items-center"
            >
              <h3 className="text-xl font-medium tracking-tight">{t(`audience.${key}.title`)}</h3>
              <p className="text-muted max-w-prose leading-relaxed">{t(`audience.${key}.text`)}</p>
              <TextLink href={href}>{t(`audience.${key}.link`)}</TextLink>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="facts" title={t("factsTitle")} className={sectionTight}>
        <ul className="grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {FACTS.map(({ key, icon: Icon }) => (
            <li key={key} className="flex gap-4">
              <Icon className="text-primary-600 mt-0.5 size-6 shrink-0" aria-hidden />
              <div className="flex flex-col gap-1">
                <h3 className="font-semibold">{t(`facts.${key}.title`)}</h3>
                <p className="text-muted text-sm leading-relaxed">{t(`facts.${key}.text`)}</p>
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <section
        aria-labelledby="start-title"
        className="max-w-site mx-auto w-full px-4 pt-6 pb-16 sm:px-8 lg:pb-24"
      >
        <div className="bg-subtle flex flex-col items-start justify-between gap-6 rounded-3xl p-6 sm:p-10 lg:flex-row lg:items-center">
          <div className="max-w-xl">
            <h2 id="start-title" className="text-2xl font-medium tracking-tight sm:text-3xl">
              {t("ctaTitle")}
            </h2>
            <p className="text-muted mt-2 leading-relaxed">{t("ctaText")}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href={ROUTES.textbooks} className={buttonVariants({ size: "lg" })}>
              {t("cta")}
            </Link>
            <Link
              href={ROUTES.help}
              className={buttonVariants({ size: "lg", variant: "secondary" })}
            >
              {t("ctaHelp")}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
