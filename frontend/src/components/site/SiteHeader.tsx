"use client";

import { useState } from "react";
import { Menu } from "lucide-react";
import { useTranslations } from "next-intl";
import { Logo } from "@/components/layout/Logo";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { UserMenu } from "@/components/layout/UserMenu";
import { SeasonDecor } from "@/components/season/SeasonDecor";
import { Dialog } from "@/components/ui/Dialog";
import { SiteLocaleMenu } from "./SiteLocaleMenu";
import { SiteNav } from "./SiteNav";
import { StaffPanelLink } from "./StaffPanelLink";

const iconButton =
  "border-input-border bg-field hover:bg-subtle size-11 rounded-lg border transition-colors";

/**
 * Sayt sarlavhasi: logo, nav, til, qorong'i rejim, "Kirish"/avatar. Mobilda gamburger va yon panel.
 * Suzuvchi "orol": tepadan 12px pastda, ekran enidan torroq, yumaloq burchakli, ostidagi kontent xira ko'rinadi.
 */
export function SiteHeader({ showPresentations = true }: { showPresentations?: boolean }) {
  const t = useTranslations("site");
  const [open, setOpen] = useState(false);

  return (
    <header className="present:hidden sticky top-3 z-40 mt-3 px-3 sm:px-6 print:hidden">
      <div className="max-w-site border-border bg-background/85 supports-[backdrop-filter]:bg-background/70 relative mx-auto flex items-center gap-3 rounded-md border px-3 py-2.5 backdrop-blur-md sm:px-5 md:gap-3 lg:gap-7">
        <SeasonDecor kind="navbar" />
        {/* Telefonda (341–400px) ham "darslik365" yozuvi bilan, kichikroq; juda tor (≤340px) — faqat belgi */}
        <Logo height={30} className="max-[400px]:hidden" />
        <Logo height={24} className="max-[340px]:hidden min-[401px]:hidden" />
        <Logo variant="mark" height={30} className="min-[341px]:hidden" />
        <SiteNav className="hidden xl:block" showPresentations={showPresentations} />
        <div className="ml-auto flex items-center gap-2">
          <StaffPanelLink />
          <SiteLocaleMenu className="hidden md:block" />
          <ThemeToggle className={`${iconButton} hidden md:inline-flex`} />
          <UserMenu signInClassName="h-11 rounded-lg px-[1.125rem] text-sm font-medium" />
          <button
            type="button"
            aria-label={t("openMenu")}
            aria-haspopup="dialog"
            aria-expanded={open}
            onClick={() => setOpen(true)}
            className={`${iconButton} text-foreground inline-flex items-center justify-center xl:hidden`}
          >
            <Menu className="size-5" aria-hidden />
          </button>
        </div>
      </div>
      <Dialog open={open} onOpenChange={setOpen} title={t("menu")} placement="right">
        <SiteNav
          orientation="vertical"
          onNavigate={() => setOpen(false)}
          showPresentations={showPresentations}
        />
        <div className="border-border flex flex-col gap-3 border-t pt-4">
          <SiteLocaleMenu variant="inline" />
          <div className="flex items-center gap-3">
            <ThemeToggle className={`${iconButton} inline-flex`} />
          </div>
        </div>
      </Dialog>
    </header>
  );
}
