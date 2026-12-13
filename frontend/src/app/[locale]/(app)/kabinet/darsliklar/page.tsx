import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { GradeTextbooks } from "@/components/cabinet/GradeTextbooks";
import { routing } from "@/lib/i18n/routing";

type Props = PageProps<"/[locale]/kabinet/darsliklar">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "cabinet.nav" });
  return { title: t("textbooks"), robots: { index: false, follow: false } };
}

/** O'quvchi paneli ichidagi darsliklar: sinf, fan, kitob; kitob tanlansa mundarija xaritasi. */
export default async function Page({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return (
    <Suspense>
      <GradeTextbooks />
    </Suspense>
  );
}
