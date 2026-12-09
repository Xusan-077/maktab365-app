"use client";

import { BarChart3, ListChecks } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { gamesAdminSection, TOPICS_SECTION, type GamesAdminSection } from "@/lib/admin/game-topics";
import { Link, usePathname } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { GamesDashboard } from "./GamesDashboard";
import { GameTopicsView } from "./GameTopicsView";

function SectionNav({ current }: { current: GamesAdminSection }) {
  const t = useTranslations("admin.games.tabs");
  const pathname = usePathname();
  const items = [
    { id: "dashboard" as const, href: pathname, icon: BarChart3 },
    { id: "topics" as const, href: `${pathname}?${TOPICS_SECTION}`, icon: ListChecks },
  ];
  return (
    <nav aria-label={t("label")} className="border-border flex gap-1 border-b lg:hidden">
      {items.map(({ id, href, icon: Icon }) => (
        <Link
          key={id}
          href={href}
          aria-current={current === id ? "page" : undefined}
          data-testid={`games-tab-${id}`}
          className={cn(
            "-mb-px inline-flex min-h-11 items-center gap-2 border-b-2 px-4 text-sm font-medium transition-colors",
            current === id
              ? "border-primary-600 text-foreground"
              : "text-muted hover:text-foreground border-transparent",
          )}
        >
          <Icon aria-hidden className="size-4" />
          {t(id)}
        </Link>
      ))}
    </nav>
  );
}

/** `/admin/oyinlar`: «Dashboard» (standart) va «Mavzular» (`?bolim=mavzular` yoki filtrlar). */
export function GamesAdminView() {
  const pathname = usePathname();
  const section = gamesAdminSection(useSearchParams());
  const nav = <SectionNav current={section} />;
  return section === "topics" ? (
    <GameTopicsView nav={nav} />
  ) : (
    <GamesDashboard nav={nav} returnTo={pathname} />
  );
}
