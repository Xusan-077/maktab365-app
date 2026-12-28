import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { MainAdminOnly } from "@/components/admin/AdminOnly";
import { SeasonView } from "@/components/admin/season/SeasonView";
import { routing } from "@/lib/i18n/routing";

type Props = PageProps<"/[locale]/admin/season">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "admin.season" });
  return { title: t("title") };
}

export default async function AdminSeasonPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return (
    <MainAdminOnly>
      <SeasonView />
    </MainAdminOnly>
  );
}
