import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { PresentationCatalogCard } from "@/components/presentations/catalog/PresentationCatalogCard";
import { Link } from "@/lib/i18n/navigation";
import type { PresentationCard } from "@/lib/presentations/catalog";
import { ROUTES } from "@/lib/utils/routes";

/**
 * Bosh sahifa: bir nechta taqdimot va katalogga havola. `demos` — demo taqdimot kartalari (faqat lokal),
 * backend kartalaridan oldin. Ikkalasi ham bo'sh yoki xato bo'lsa — ko'rsatilmaydi.
 */
export function PresentationsSection({
  items,
  demos,
}: {
  items: PresentationCard[] | null;
  demos?: ReactNode;
}) {
  const t = useTranslations("home.presentations");
  if (!items?.length && !demos) return null;
  return (
    <section aria-labelledby="home-presentations" className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex max-w-2xl flex-col gap-2">
          <h2 id="home-presentations" className="text-[1.75rem] font-extrabold tracking-[-0.02em]">
            {t("title")}
          </h2>
          <p className="text-muted text-pretty">{t("lead")}</p>
        </div>
        <Link
          href={ROUTES.presentations}
          className="text-link text-[0.9375rem] font-semibold hover:underline"
        >
          {t("all")}
        </Link>
      </div>
      {demos}
      {items?.length ? (
        <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <li key={item.id}>
              <PresentationCatalogCard item={item} compact />
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
