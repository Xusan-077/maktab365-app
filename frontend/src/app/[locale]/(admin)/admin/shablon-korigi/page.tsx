import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { TemplatePreviewView } from "@/components/admin/template-decks/TemplatePreviewView";
import { routing } from "@/lib/i18n/routing";

type Props = PageProps<"/[locale]/admin/shablon-korigi">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "slideRenderer.preview" });
  return { title: t("title") };
}

export default async function Page({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return <TemplatePreviewView />;
}
