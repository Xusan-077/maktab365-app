"use client";

import { useState, type ReactNode } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { controlClasses } from "@/components/ui/Field";
import { cn } from "@/lib/utils/cn";

/** Ro'yxat qidiruvi: barcha admin filtr panellarida bir xil maydon. */
export function FilterSearch({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  return (
    <div className="relative min-w-0">
      <Search
        className="text-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
        aria-hidden
      />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={label}
        placeholder={label}
        className={cn(controlClasses, "h-11 pl-9 text-base sm:h-10 sm:text-sm")}
      />
    </div>
  );
}

/**
 * Admin ro'yxatlarining filtr paneli. Katta ekranda qidiruv va filtrlar bir qatorda; telefonda
 * qidiruv va «Filtrlar (N)» tugmasi — filtrlar pastdan chiqadigan panelda (darhol qo'llanadi).
 */
export function FilterBar({
  search,
  active,
  children,
  label,
}: {
  search?: ReactNode;
  /** Tanlangan filtrlar soni (qidiruvsiz) — mobil tugmada ko'rinadi. */
  active: number;
  /** Filtrlar (Select'lar). */
  children: ReactNode;
  label?: string;
}) {
  const t = useTranslations("admin.filters");
  const [open, setOpen] = useState(false);
  const title = active > 0 ? t("withCount", { count: active }) : t("label");

  return (
    <div
      role="search"
      aria-label={label}
      className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(11rem,1fr))]"
    >
      {search}
      <div className="hidden sm:contents">{children}</div>
      <Button
        variant="secondary"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        data-testid="admin-filters-open"
        className={cn("sm:hidden", !search && "col-span-2")}
      >
        <SlidersHorizontal className="size-4" aria-hidden />
        {title}
      </Button>
      <Dialog open={open} onOpenChange={setOpen} title={t("label")} placement="bottom">
        {open && (
          <div className="flex flex-col gap-3 pb-[env(safe-area-inset-bottom)]">
            {children}
            <Button onClick={() => setOpen(false)}>{t("show")}</Button>
          </div>
        )}
      </Dialog>
    </div>
  );
}
