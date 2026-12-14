"use client";

import { ChevronRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { Link } from "@/lib/i18n/navigation";
import type { Rating, RatingParams } from "@/lib/rating/api";
import { ratingHref } from "@/lib/rating/url";

/** Bosib o'tilgan bosqichlar: har biriga qaytish mumkin. */
export function RatingCrumbs({
  base,
  period,
  path,
  grade: { grade, class_letter: letter },
}: {
  base: string;
  period: Rating["period"];
  path: Rating["path"];
  grade: RatingParams;
}) {
  const t = useTranslations("rating");
  const locale = useLocale() as Locale;
  const { region, district, school } = path;
  const crumbs = [
    { label: t("country"), href: ratingHref(base, period) },
    region && {
      label: getLocalized(region.name, locale),
      href: ratingHref(base, period, { viloyat: region.code }),
    },
    district && {
      label: getLocalized(district.name, locale),
      href: ratingHref(base, period, { tuman: district.code }),
    },
    school && {
      label: t("school", { number: school.number }),
      href: ratingHref(base, period, { maktab: school.id }),
    },
    school &&
      grade && {
        label: t("class", { grade, letter: letter === "other" ? "" : (letter ?? "") }),
        href: ratingHref(base, period, { maktab: school.id, sinf: `${grade}-${letter}` }),
      },
  ].filter((crumb) => !!crumb);

  return (
    <nav aria-label={t("path")}>
      <ol className="text-muted flex flex-wrap items-center gap-1 text-sm">
        {crumbs.map((crumb, index) => (
          <li key={crumb.href} className="flex items-center gap-1">
            {index > 0 && <ChevronRight className="size-4" aria-hidden />}
            {index === crumbs.length - 1 ? (
              <span aria-current="page" className="text-foreground py-2 font-semibold">
                {crumb.label}
              </span>
            ) : (
              <Link href={crumb.href} className="text-link py-2 hover:underline">
                {crumb.label}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
