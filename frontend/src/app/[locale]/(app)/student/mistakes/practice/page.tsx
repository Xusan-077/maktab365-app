import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { MistakesPractice } from "@/components/mistakes/MistakesPractice";
import { routing } from "@/lib/i18n/routing";
import { NOINDEX } from "@/lib/seo/metadata";

type Props = PageProps<"/[locale]/student/mistakes/practice">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "mistakes" });
  return { title: t("title"), robots: NOINDEX };
}

export default async function Page({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <Suspense>
        <MistakesPractice />
      </Suspense>
    </div>
  );
}
