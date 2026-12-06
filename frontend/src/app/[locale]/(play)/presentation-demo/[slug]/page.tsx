import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { HtmlDeckViewer } from "@/components/presentation-demo/HtmlDeckViewer";
import { PresentationViewer } from "@/components/presentation-demo/PresentationViewer";
import { routing } from "@/lib/i18n/routing";
import { DEMO_DECK_SLUGS, getDemoPresentation, isDemoEnabled } from "@/lib/presentation-demo/decks";

type Props = PageProps<"/[locale]/presentation-demo/[slug]">;

export function generateStaticParams() {
  return DEMO_DECK_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale) || !isDemoEnabled()) notFound();
  const item = getDemoPresentation(slug);
  if (!item) notFound();
  const t = await getTranslations({ locale, namespace: "presentationDemo" });
  return {
    title: t("metaTitle", { title: item.deck.title }),
    robots: { index: false, follow: false },
  };
}

/** Barcha demo taqdimotlar shu bitta sahifada ochiladi: JSON va HTML ko'rgichi bir xil qobiqda. */
export default async function Page({ params }: Props) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale) || !isDemoEnabled()) notFound();
  setRequestLocale(locale);
  const item = getDemoPresentation(slug);
  if (!item) notFound();

  return item.kind === "html" ? (
    <HtmlDeckViewer deck={item.deck} />
  ) : (
    <PresentationViewer deck={item.deck} />
  );
}
