import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { WordGameSetup } from "@/components/word-game/WordGameSetup";
import { routing } from "@/lib/i18n/routing";
import { buildMetadata } from "@/lib/seo/metadata";
import { ROUTES } from "@/lib/utils/routes";

type Props = PageProps<"/[locale]/games/word-game">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "wordGame" });
  return buildMetadata({
    locale,
    path: ROUTES.wordGame,
    title: t("title"),
    description: t("lead"),
    noindex: true,
  });
}

export default async function Page({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <WordGameSetup />
    </Suspense>
  );
}
