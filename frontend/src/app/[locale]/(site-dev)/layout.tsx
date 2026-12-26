import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { ScopedMessages } from "@/components/layout/ScopedMessages";
import { MotionProvider } from "@/components/ui/motion";
import { routing } from "@/lib/i18n/routing";

export default async function SiteDevLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return (
    <ScopedMessages scope="site-dev">
      <MotionProvider>{children}</MotionProvider>
    </ScopedMessages>
  );
}
