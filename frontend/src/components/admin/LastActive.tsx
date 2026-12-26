"use client";

import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/lib/i18n/config";
import { daysAgo, formatDate } from "@/lib/utils/format-date";

/** Oxirgi faollik: bugun, kecha, N kun oldin; bir oydan eski — sana. */
export function LastActive({ value }: { value: string | null }) {
  const t = useTranslations("admin.users.lastActive");
  const locale = useLocale() as Locale;
  const days = daysAgo(value);
  if (!value || days === null) return <>{t("never")}</>;
  return (
    <time dateTime={value} title={formatDate(value, locale, "dateTime")}>
      {days <= 0
        ? t("today")
        : days === 1
          ? t("yesterday")
          : days <= 30
            ? t("daysAgo", { days })
            : formatDate(value, locale, "date")}
    </time>
  );
}
