import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { TeacherPresentationCatalogView } from "@/components/teacher-presentations/TeacherPresentationCatalogView";
import { routing } from "@/lib/i18n/routing";

type Props = PageProps<"/[locale]/teacher/presentations/catalog">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "presentationsCatalog.meta" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

/** Taqdimotlar katalogi panel ichida. */
export default async function Page({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return (
    <Suspense>
      <TeacherPresentationCatalogView />
    </Suspense>
  );
}
