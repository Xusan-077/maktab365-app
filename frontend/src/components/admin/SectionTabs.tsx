"use client";

import type { LucideIcon } from "lucide-react";
import { Link, usePathname } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils/cn";

export interface SectionTab<Id extends string> {
  id: Id;
  icon: LucideIcon;
  label: string;
  /** Query (`?…` yoki bo'sh) — joriy sahifa yo'liga qo'shiladi. */
  query: string;
}

/** Bo'limlar tablari — faqat mobilda; kattada ular sidebar'da (`admin-nav` `children`). */
export function SectionTabs<Id extends string>({
  label,
  tabs,
  current,
  testIdPrefix,
}: {
  label: string;
  tabs: readonly SectionTab<Id>[];
  current: Id;
  testIdPrefix: string;
}) {
  const pathname = usePathname();
  return (
    <nav
      aria-label={label}
      className="border-border flex [scrollbar-width:none] gap-1 overflow-x-auto overflow-y-hidden border-b lg:hidden"
    >
      {tabs.map(({ id, icon: Icon, label: text, query }) => (
        <Link
          key={id}
          href={`${pathname}${query}`}
          aria-current={current === id ? "page" : undefined}
          data-testid={`${testIdPrefix}-${id}`}
          className={cn(
            "-mb-px inline-flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-3 text-sm font-medium transition-colors",
            current === id
              ? "border-primary-600 text-foreground"
              : "text-muted hover:text-foreground border-transparent",
          )}
        >
          <Icon aria-hidden className="size-4" />
          {text}
        </Link>
      ))}
    </nav>
  );
}
