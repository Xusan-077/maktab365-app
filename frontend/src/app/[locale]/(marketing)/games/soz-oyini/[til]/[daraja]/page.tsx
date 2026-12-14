import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { WordSetsView } from "@/components/word-game/WordSetsView";
import { routing } from "@/lib/i18n/routing";
import { buildMetadata } from "@/lib/seo/metadata";
import { wordSetsPath } from "@/lib/utils/routes";
import { WORD_LANGUAGES, WORD_LEVELS } from "@/lib/word-game/logic";

type Props = PageProps<"/[locale]/games/soz-oyini/[til]/[daraja]">;

/** Faqat ma'lum til va darajalar — boshqasi haqiqiy 404. */
export const dynamicParams = false;

export function generateStaticParams() {
  return WORD_LANGUAGES.flatMap((til) =>
    WORD_LEVELS.map((level) => ({ til, daraja: level.toLowerCase() })),
  );
}

async function resolve(params: Props["params"]) {
  const { locale, til, daraja } = await params;
  const language = WORD_LANGUAGES.find((item) => item === til);
  const level = WORD_LEVELS.find((item) => item.toLowerCase() === daraja);
  if (!hasLocale(routing.locales, locale) || !language || !level) notFound();
  return { locale, language, level };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, language, level } = await resolve(params);
  const t = await getTranslations({ locale, namespace: "wordGame" });
  return buildMetadata({
    locale,
    path: wordSetsPath(language, level),
    title: `${t("title")} · ${level} · ${t(`languages.${language}`)}`,
    description: t("sets.lead"),
    noindex: true,
  });
}

export default async function Page({ params }: Props) {
  const { locale, language, level } = await resolve(params);
  setRequestLocale(locale);
  return <WordSetsView key={`${language}-${level}`} language={language} level={level} />;
}
