import { notFound } from "next/navigation";
import { ScopedMessages } from "@/components/layout/ScopedMessages";
import { MotionProvider } from "@/components/ui/motion";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { MAIN_CONTENT_ID } from "@/components/layout/SkipLink";
import { HeroIntro } from "@/components/home/HeroIntro";
import { SeasonZone } from "@/components/season/SeasonProvider";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SmoothScroll } from "@/components/ui/SmoothScroll";
import { routing } from "@/lib/i18n/routing";
import { hasAnyPresentations } from "@/lib/presentations/server";

/** Ochiq (marketing) sayt: header va footer (mobilda gamburger menyu, pastki navigatsiya yo'q). Panel va kirish sahifalarida bular yo'q. */
export default async function MarketingLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const showPresentations = await hasAnyPresentations();

  return (
    <ScopedMessages scope="marketing">
      <MotionProvider>
        <SeasonZone zone="full">
          <div data-layout="marketing" className="flex min-h-dvh flex-col">
            <HeroIntro />
            <SmoothScroll />
            <SiteHeader showPresentations={showPresentations} />
            <main id={MAIN_CONTENT_ID} tabIndex={-1} className="flex-1 focus:outline-none">
              {children}
            </main>
            <SiteFooter showPresentations={showPresentations} />
          </div>
        </SeasonZone>
      </MotionProvider>
    </ScopedMessages>
  );
}
