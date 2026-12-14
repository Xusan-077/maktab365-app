import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { LevelView } from "@/components/rank/level/LevelView";
import { routing } from "@/lib/i18n/routing";
import { NOINDEX } from "@/lib/seo/metadata";

type Props = PageProps<"/[locale]/kabinet/daraja">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "level" });
  return { title: t("title"), robots: NOINDEX };
}

export default async function Page({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return (
    <Suspense>
      <LevelView />
    </Suspense>
  );
}
