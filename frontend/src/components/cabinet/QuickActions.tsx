"use client";

import type { LucideIcon } from "lucide-react";
import { Map as MapIcon, Medal, RotateCcw, Trophy } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { m, listItem } from "@/components/ui/motion";
import { useAuth } from "@/hooks/useAuth";
import { useXp } from "@/hooks/useXp";
import { Link } from "@/lib/i18n/navigation";
import { mistakeQueries } from "@/lib/mistakes/api";
import { cn } from "@/lib/utils/cn";
import { ROUTES } from "@/lib/utils/routes";

interface Tile {
  href: string;
  icon: LucideIcon;
  title: string;
  note: string;
  tone: string;
}

/** Bosh sahifadagi 4 ta katta tugma: darsliklar xaritasi, daraja, xatolar, reyting. */
export function QuickActions() {
  const t = useTranslations("cabinet.home");
  const { signedIn } = useAuth();
  const xp = useXp().data ?? 0;
  const mistakes = useQuery({ ...mistakeQueries.summary(), enabled: signedIn }).data?.total;

  const tiles: Tile[] = [
    {
      href: ROUTES.cabinetTextbooks,
      icon: MapIcon,
      title: t("textbooks"),
      note: t("textbooksNote"),
      tone: "bg-primary-soft text-primary-soft-foreground",
    },
    {
      href: ROUTES.cabinetLevel,
      icon: Medal,
      title: t("level"),
      note: t("levelNote", { xp }),
      tone: "bg-accent-soft text-accent-soft-foreground",
    },
    {
      href: ROUTES.cabinetMistakes,
      icon: RotateCcw,
      title: t("mistakes"),
      note: mistakes === undefined ? "" : t("mistakesNote", { count: mistakes }),
      tone: "bg-danger-soft text-danger-soft-foreground",
    },
    {
      href: ROUTES.cabinetRating,
      icon: Trophy,
      title: t("rating"),
      note: t("ratingNote"),
      tone: "bg-success-soft text-success-soft-foreground",
    },
  ];

  return (
    <nav aria-label={t("quickLabel")}>
      <m.ul
        initial="hidden"
        animate="show"
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
        data-testid="quick-actions"
      >
        {tiles.map(({ href, icon: Icon, title, note, tone }, index) => (
          <m.li key={href} variants={listItem} custom={index}>
            <Link
              href={href}
              className="group border-border bg-surface hover:border-link/40 flex h-full flex-col gap-3 rounded-2xl border p-4 transition-[transform,border-color] duration-200 hover:-translate-y-0.5 sm:flex-row sm:items-center"
            >
              <span
                className={cn(
                  "flex size-11 flex-none items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-6 motion-reduce:transform-none",
                  tone,
                )}
              >
                <Icon className="size-5" aria-hidden />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="text-foreground font-semibold">{title}</span>
                <span className="text-muted min-h-5 truncate text-sm">{note}</span>
              </span>
            </Link>
          </m.li>
        ))}
      </m.ul>
    </nav>
  );
}
