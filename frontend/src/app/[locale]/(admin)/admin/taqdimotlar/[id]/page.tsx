import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { DeckEditorView } from "@/components/admin/presentations/DeckEditorView";
import { Skeleton } from "@/components/ui/Skeleton";
import { isUuid } from "@/lib/admin/ids";
import { routing } from "@/lib/i18n/routing";

type Props = PageProps<"/[locale]/admin/taqdimotlar/[id]">;

/** Id'lar bazada (build vaqtida noma'lum): bitta namuna yo'l prerender uchun, qolganlari so'rovda. */
const SAMPLE_ID = "00000000-0000-4000-8000-000000000000";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale, id: SAMPLE_ID }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "deckEditor" });
  return { title: t("metaTitle") };
}

export default async function AdminPresentationPage({ params }: Props) {
  const { locale, id } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  if (!isUuid(id)) notFound();
  // `?qaytish=` o'qiladi (useSearchParams) — Suspense chegarasi kerak.
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <DeckEditorView id={id} />
    </Suspense>
  );
}
