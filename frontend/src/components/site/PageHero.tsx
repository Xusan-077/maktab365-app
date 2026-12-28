import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Reveal } from "@/components/ui/reveal";
import { ROUTES } from "@/lib/utils/routes";
import { Breadcrumbs } from "./Breadcrumbs";

/**
 * Sarlavha menyusidagi ichki sahifalarning yagona tepa qismi: yo'l, `h1`, izoh va ixtiyoriy amal.
 * Sahifaning o'z shriftidan mustaqil (`font-sans`) — hammasida bir xil ko'rinadi.
 */
export function PageHero({
  page,
  title,
  lead,
  action,
}: {
  /** `nav.*` i18n kaliti — yo'ldagi joriy sahifa nomi. */
  page: "textbooks" | "presentations" | "games" | "about";
  title: string;
  lead: string;
  action?: ReactNode;
}) {
  const t = useTranslations("nav");
  return (
    <Reveal immediate className="flex flex-col gap-4 font-sans">
      <Breadcrumbs items={[{ label: t("home"), href: ROUTES.home }, { label: t(page) }]} />
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div className="flex max-w-2xl flex-col gap-3">
          <h1 className="text-3xl font-medium tracking-tight text-balance sm:text-4xl">{title}</h1>
          <p className="text-muted text-sm font-normal text-pretty sm:text-base">{lead}</p>
        </div>
        {action}
      </header>
    </Reveal>
  );
}
