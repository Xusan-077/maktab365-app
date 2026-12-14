import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { TeacherPresentationView } from "@/components/teacher-presentations/TeacherPresentationView";
import { isUuid } from "@/lib/admin/ids";
import { routing } from "@/lib/i18n/routing";

/** Id'lar bazada: bitta namuna yo'l oldindan quriladi, qolganlari so'rov vaqtida. */
const SAMPLE_ID = "00000000-0000-4000-8000-000000000000";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale, id: SAMPLE_ID }));
}

type Props = PageProps<"/[locale]/teacher/presentations/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "teacherPresentations" });
  return { title: t("view.title"), robots: { index: false, follow: false } };
}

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
  return <TeacherPresentationView id={id} />;
}
