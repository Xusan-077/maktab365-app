import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { DeckPageView } from "@/components/template-decks/DeckPageView";
import { isUuid } from "@/lib/admin/ids";
import { routing } from "@/lib/i18n/routing";
import { ROUTES } from "@/lib/utils/routes";

const SAMPLE_ID = "00000000-0000-4000-8000-000000000000";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale, id: SAMPLE_ID }));
}

type Props = PageProps<"/[locale]/teacher/presentations/catalog/[id]">;

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function Page({ params }: Props) {
  return (
    <Suspense>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: Pick<Props, "params">) {
  const { locale, id } = await params;
  if (!hasLocale(routing.locales, locale) || !isUuid(id)) notFound();
  setRequestLocale(locale);
  return <DeckPageView id={id} backHref={ROUTES.teacherPresentationCatalog} overlay />;
}
