import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { WordGamePlay } from "@/components/word-game/WordGamePlay";
import { routing } from "@/lib/i18n/routing";
import { NOINDEX } from "@/lib/seo/metadata";

type Props = PageProps<"/[locale]/games/soz-oyini/oynash">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "wordGame" });
  return { title: t("title"), robots: NOINDEX };
}

export default async function Page({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return <WordGamePlay />;
}
