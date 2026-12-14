import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AccountGate } from "@/components/cabinet/AccountGate";
import { SettingsView } from "@/components/cabinet/SettingsView";
import { routing } from "@/lib/i18n/routing";

type Props = PageProps<"/[locale]/sozlamalar">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "settings" });
  // Shaxsiy sahifalar qidiruv tizimlariga kerak emas
  return { title: t("title"), robots: { index: false, follow: false } };
}

export default async function SettingsPage({ params, searchParams }: Props) {
  const { locale } = await params;
  const { tahrir } = await searchParams;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return (
    <AccountGate>
      <SettingsView
        googleClientId={process.env.GOOGLE_CLIENT_ID || undefined}
        openProfile={tahrir === "profil"}
      />
    </AccountGate>
  );
}
