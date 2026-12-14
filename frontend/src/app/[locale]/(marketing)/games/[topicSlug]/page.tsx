import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { GameTopicLanding, GameTopicLandingSkeleton } from "@/components/games/GameTopicLanding";
import { getGameTopic } from "@/lib/games/server";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { routing } from "@/lib/i18n/routing";
import { buildMetadata, splitKeywords, TITLE_MAX, TITLE_SUFFIX } from "@/lib/seo/metadata";
import { gameTopicPath } from "@/lib/utils/routes";

type Props = PageProps<"/[locale]/games/[topicSlug]">;

/** Mavzular bazada: bitta namuna yo'l prerender uchun, haqiqiylari birinchi so'rovda quriladi. */
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale, topicSlug: "namuna" }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, topicSlug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const topic = await getGameTopic(topicSlug);
  if (!topic) notFound();
  const t = await getTranslations({ locale, namespace: "games.topicPage" });
  const tm = await getTranslations({ locale, namespace: "meta" });
  const subject = topic.subject ? getLocalized(topic.subject.title, locale as Locale) : null;
  const values = { topic: topic.title, grade: topic.grade, count: topic.question_count };
  // Uzun mavzu nomida sinf/fan qismi kesilib qolmasin: sig'masa — faqat «mavzu — o'yin-test».
  const full = subject ? t("metaTitle", { ...values, subject }) : t("metaTitleFree", values);
  const title = full.length <= TITLE_MAX - TITLE_SUFFIX.length ? full : t("metaTitleShort", values);
  return buildMetadata({
    locale,
    path: gameTopicPath(topic.slug),
    title,
    description: subject
      ? t("metaDescription", { ...values, subject })
      : t("metaDescriptionFree", values),
    keywords: [topic.title, ...(subject ? [subject] : []), ...splitKeywords(tm("keywords"))],
  });
}

/** O'yin mavzusi sahifasi (indekslanadi): mavzu, o'yin tanlovi, darslik va shu fanning boshqa mavzulari. */
export default function GameTopicPage({ params }: Props) {
  return (
    <Suspense fallback={<GameTopicLandingSkeleton />}>
      <GameTopicContent params={params} />
    </Suspense>
  );
}

async function GameTopicContent({ params }: Pick<Props, "params">) {
  const { locale, topicSlug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const topic = await getGameTopic(topicSlug);
  if (!topic) notFound();
  return <GameTopicLanding topic={topic} locale={locale} />;
}
