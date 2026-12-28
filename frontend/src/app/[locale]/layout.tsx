import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Inter, Manrope, Nunito, Onest, Plus_Jakarta_Sans, Source_Serif_4 } from "next/font/google";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { ScopedMessages } from "@/components/layout/ScopedMessages";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AuthModal, AuthModalUrlOpener } from "@/components/auth/AuthModal";
import { SeasonProvider } from "@/components/season/SeasonProvider";
import { Analytics } from "@/components/layout/Analytics";
import { AuthProvider } from "@/components/layout/AuthProvider";
import { MiniAppBoot } from "@/components/telegram/MiniAppBoot";
import { PreferencesProvider } from "@/components/layout/PreferencesProvider";
import { QueryProvider } from "@/components/layout/QueryProvider";
import { ServiceWorkerRegister } from "@/components/layout/ServiceWorkerRegister";
import { SkipLink } from "@/components/layout/SkipLink";
import { Toaster } from "@/components/ui/Toast";
import { routing } from "@/lib/i18n/routing";
import { OG_IMAGES, SITE_URL } from "@/lib/i18n/seo";
import { OG_LOCALES, splitKeywords, TITLE_SUFFIX } from "@/lib/seo/metadata";
import { seasonIcon } from "@/lib/season/icon";
import { getSiteSeason } from "@/lib/season/server";
import { PREFERENCES_INIT_SCRIPT } from "@/lib/utils/preferences";
import "../globals.css";
import "../seasons.css";

/** Asosiy shrift (redesign): lotin + kirill, 400–800. Inter faqat zaxira (latin-ext/cyrillic-ext). */
const onest = Onest({
  variable: "--font-onest",
  subsets: ["latin", "cyrillic"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "latin-ext", "cyrillic", "cyrillic-ext"],
  display: "swap",
  // Zaxira: brauzer faqat Onest'da yo'q harf uchrasa yuklaydi.
  preload: false,
});

/**
 * Dizayn tizimi shriftlari (`font-ui`, `font-book` — `globals.css`): o'qish oynasi, taqdimot va admin
 * mavzu muharriri. Faqat shu sahifalarda kerak — oldindan yuklanmaydi (`preload: false`).
 */
const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin", "cyrillic"],
  display: "swap",
  preload: false,
});

/** Faqat kitob sarlavhasi uchun. */
const sourceSerif = Source_Serif_4({
  variable: "--font-source-serif",
  subsets: ["latin", "cyrillic"],
  weight: ["600", "700"],
  display: "swap",
  preload: false,
});

/** Interaktiv o'yinlar (`font-game`): faqat lotin — kirill matni Onest'ga tushadi. */
const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin", "latin-ext"],
  weight: ["500", "600", "700", "800"],
  display: "swap",
  preload: false,
});

/**
 * Sirli quti (`game-box-type` klassi; `font-*` nomi tailwind-merge bilan `font-game` ni o'chirib yuboradi): yumaloq, qalin o'yin-shou shrifti — multfilm uslubidagi karta rasmlariga
 * mos. Lotin + kirill; faqat o'yin sahifasida kerak — oldindan yuklanmaydi.
 */
const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin", "latin-ext", "cyrillic"],
  weight: ["700", "800", "900"],
  display: "swap",
  preload: false,
});

/**
 * Brend ko'k rangi: brauzer interfeysi va PWA manifest uchun. `viewportFit: "cover"` — iOS'da
 * `env(safe-area-inset-*)` qiymat oladi (pastki panellar "home indicator" ustida turadi).
 */
export const viewport: Viewport = { themeColor: "#1554D1", viewportFit: "cover" };

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "meta" });
  const brand = await getTranslations({ locale, namespace: "brand" });
  // Google Search Console / Yandex Webmaster tasdiqlash qiymatlari env'dan (bo'sh bo'lsa teg chiqmaydi).
  const google = process.env.GOOGLE_SITE_VERIFICATION?.trim();
  const yandex = process.env.YANDEX_VERIFICATION?.trim();
  const { season } = await getSiteSeason();
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: t("title"), template: `%s${TITLE_SUFFIX}` },
    description: t("description"),
    keywords: splitKeywords(t("keywords")),
    applicationName: brand("name"),
    manifest: "/manifest.webmanifest",
    icons: {
      icon: [{ url: seasonIcon(season), type: "image/svg+xml", sizes: "any" }],
      apple: "/apple-icon.png",
    },
    // Sahifa o'z `openGraph`ini bermasa shu ishlatiladi; sahifadagisi to'liq almashtiradi (`buildMetadata`).
    openGraph: {
      type: "website",
      siteName: brand("name"),
      title: t("title"),
      description: t("description"),
      locale: OG_LOCALES[locale],
      images: OG_IMAGES,
    },
    twitter: { card: "summary_large_image", title: t("title"), description: t("description") },
    ...(google || yandex
      ? { verification: { ...(google ? { google } : {}), ...(yandex ? { yandex } : {}) } }
      : {}),
  };
}

export default async function RootLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const { season, holiday } = await getSiteSeason();

  return (
    <html
      lang={locale}
      data-season={season}
      className={`${onest.variable} ${inter.variable} ${manrope.variable} ${sourceSerif.variable} ${jakarta.variable} ${nunito.variable} h-full`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: PREFERENCES_INIT_SCRIPT }} />
      </head>
      <body className="bg-background text-foreground min-h-full font-sans antialiased">
        <ScopedMessages scope="root">
          <SeasonProvider season={season} holiday={holiday}>
            <QueryProvider>
              <AuthProvider>
                <PreferencesProvider />
                <MiniAppBoot />
                <SkipLink />
                <ServiceWorkerRegister />
                {children}
                <Toaster />
                <AuthModal />
                <Suspense>
                  <AuthModalUrlOpener />
                </Suspense>
              </AuthProvider>
            </QueryProvider>
          </SeasonProvider>
        </ScopedMessages>
        <Analytics />
      </body>
    </html>
  );
}
