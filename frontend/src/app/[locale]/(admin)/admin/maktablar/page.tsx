import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { SchoolsView } from "@/components/admin/schools/SchoolsView";
import { routing } from "@/lib/i18n/routing";

type Props = PageProps<"/[locale]/admin/maktablar">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "admin.schools" });
  return { title: t("title") };
}

export default async function AdminSchoolsPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return <SchoolsView />;
}
