import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AdminLoginView } from "@/components/login/AdminLoginView";
import { routing } from "@/lib/i18n/routing";

type Props = PageProps<"/[locale]/kirish">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "login" });
  return { title: t("pageTitle"), robots: { index: false, follow: false } };
}

/** Boshqaruv paneliga kirish (admin/muharrir). `params` `<Suspense>` ichida o'qiladi. */
export default function LoginPage({ params }: Props) {
  return (
    <Suspense>
      <LoginContent params={params} />
    </Suspense>
  );
}

async function LoginContent({ params }: Pick<Props, "params">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return (
    <Suspense>
      <AdminLoginView />
    </Suspense>
  );
}
