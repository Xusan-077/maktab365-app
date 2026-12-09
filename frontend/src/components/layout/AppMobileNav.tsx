"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import type { PanelBase } from "@/lib/utils/routes";
import { appNavFor } from "./app-nav";

/** lg dan kichik ekranlarda panelning pastki tab bar'i (menyu bandlari sidebar bilan bir xil). */
export function AppMobileNav({ panel }: { panel: PanelBase }) {
  const t = useTranslations();
  const pathname = usePathname();

  const items = appNavFor(panel);
  // Bo'lim ichidagi ko'rinishlar (Shaxsiy | Websaytdagi): faol bo'lim bo'lsa pastki panel ustida.
  const sub = items.find((item) => item.children && item.isActive(pathname))?.children;
  return (
    <>
      {sub && (
        <div className="border-border bg-surface fixed inset-x-0 bottom-[calc(3.5rem+max(0.25rem,env(safe-area-inset-bottom)))] z-40 flex gap-2 border-t px-3 py-2 lg:hidden print:hidden">
          {sub.map((child) => (
            <Link
              key={child.href}
              href={child.href}
              aria-current={child.isActive(pathname) ? "page" : undefined}
              className={cn(
                "flex min-h-9 flex-1 items-center justify-center rounded-full border text-sm font-semibold",
                child.isActive(pathname)
                  ? "border-brand bg-brand text-white"
                  : "border-input-border text-muted",
              )}
            >
              {t(child.labelKey)}
            </Link>
          ))}
        </div>
      )}
      <nav
        aria-label={t("panel.nav.mobile")}
        className="border-border bg-surface present:hidden fixed inset-x-0 bottom-0 z-40 flex gap-1 border-t px-2 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] lg:hidden print:hidden"
      >
        {items.map(({ labelKey, href, icon: Icon, isActive }) => {
          const active = isActive(pathname);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-0.5 text-[0.6875rem] font-medium transition-colors",
                active ? "text-link" : "text-muted hover:text-foreground",
              )}
            >
              <Icon className="size-5" aria-hidden />
              <span className="max-w-full truncate">{t(labelKey)}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
