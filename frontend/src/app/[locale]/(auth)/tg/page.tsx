import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { MiniAppEntry } from "@/components/telegram/MiniAppEntry";
import { routing } from "@/lib/i18n/routing";
import { miniAppPanel } from "@/lib/telegram/mini-app";

type Props = PageProps<"/[locale]/tg">;

export const metadata: Metadata = { title: "Telegram", robots: { index: false, follow: false } };

/** Telegram Mini App kirish: domenga qarab o'quvchi/ustoz (`site`) yoki admin paneli. */
export default async function MiniAppPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  const adminUrl = process.env.ADMIN_URL?.trim() || undefined;
  return <MiniAppEntry panel={miniAppPanel(host, adminUrl)} adminUrl={adminUrl} />;
}
