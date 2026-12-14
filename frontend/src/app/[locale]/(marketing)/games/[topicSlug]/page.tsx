import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { GameTopicLanding, GameTopicLandingSkeleton } from "@/components/games/GameTopicLanding";
import { routing } from "@/lib/i18n/routing";
import { NOINDEX } from "@/lib/seo/metadata";

type Props = PageProps<"/[locale]/games/[topicSlug]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "games.page" });
  return { title: t("title"), robots: NOINDEX };
}

/** O'yin mavzusi sahifasi (faqat ustozga): o'yin tanlovi, darslik va shu fanning boshqa mavzulari. */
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
  return <GameTopicLanding slug={topicSlug} />;
}
