import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { DashboardView } from "@/components/admin/DashboardView";
import { routing } from "@/lib/i18n/routing";

type Props = PageProps<"/[locale]/admin">;

/** "Boshqaruv paneli · darslik365": `absolute` — ildiz layout shabloni brendni ikkinchi marta qo'shmasin. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const [t, brand] = await Promise.all([
    getTranslations({ locale, namespace: "admin" }),
    getTranslations({ locale, namespace: "brand" }),
  ]);
  return { title: { absolute: `${t("brand")} · ${brand("name")}` } };
}

export default async function AdminDashboardPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return <DashboardView />;
}
