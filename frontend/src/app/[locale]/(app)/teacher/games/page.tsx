import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { TeacherGameCatalogView } from "@/components/teacher-games/TeacherGameCatalogView";
import { routing } from "@/lib/i18n/routing";

type Props = PageProps<"/[locale]/teacher/games">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "games.meta" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

/** O'yinlar katalogi panel ichida: o'z ko'rinishi, havolalar panelda qoladi. */
export default async function Page({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return (
    <Suspense>
      <TeacherGameCatalogView />
    </Suspense>
  );
}
