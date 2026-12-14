"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/lib/i18n/navigation";
import type { Rating } from "@/lib/rating/api";
import { ratingHref } from "@/lib/rating/url";

/** O'zim, sinfim va maktabimning o'rni — har bosqichda ko'rinadi. */
export function RatingMe({
  base,
  period,
  me,
}: {
  base: string;
  period: Rating["period"];
  me: NonNullable<Rating["me"]>;
}) {
  const t = useTranslations("rating");
  const sinf = `${me.grade}-${me.class_letter}`;
  const items = [
    {
      label: t("myPlace"),
      standing: me.student_standing,
      href: ratingHref(base, period, { maktab: me.school, sinf }),
    },
    {
      label: t("myClass"),
      standing: me.class_standing,
      href: ratingHref(base, period, { maktab: me.school }),
    },
    {
      label: t("mySchool"),
      standing: me.school_standing,
      href: ratingHref(base, period, { tuman: me.district }),
    },
  ].filter((item) => item.standing);

  return (
    <ul className="grid grid-cols-3 gap-2" data-testid="rating-me">
      {items.map(({ label, standing, href }) => (
        <li key={label}>
          <Link
            href={href}
            className="border-primary-600 bg-primary-soft flex h-full flex-col items-center rounded-xl border p-3 text-center"
          >
            <span className="text-xs">{label}</span>
            <span className="text-2xl font-bold tabular-nums">#{standing!.rank}</span>
            <span className="text-muted text-xs tabular-nums">
              {t("xp", { xp: standing!.score })}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
