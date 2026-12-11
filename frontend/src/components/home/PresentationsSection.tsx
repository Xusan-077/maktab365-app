import { useTranslations } from "next-intl";
import { PresentationCatalogCard } from "@/components/presentations/catalog/PresentationCatalogCard";
import { Reveal } from "@/components/ui/reveal";
import { Section, sectionLinkClass } from "@/components/ui/Section";
import { Link } from "@/lib/i18n/navigation";
import type { PresentationCard } from "@/lib/presentations/catalog";
import { ROUTES } from "@/lib/utils/routes";

/** Bosh sahifa: bir nechta taqdimot va katalogga havola. Bo'sh yoki xato bo'lsa — ko'rsatilmaydi. */
export function PresentationsSection({ items }: { items: PresentationCard[] | null }) {
  const t = useTranslations("home.presentations");
  if (!items?.length) return null;
  return (
    <Section
      id="home-presentations"
      title={t("title")}
      description={t("lead")}
      action={
        <Link href={ROUTES.presentations} className={sectionLinkClass}>
          {t("all")}
        </Link>
      }
    >
      <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item, index) => (
          <li key={item.id}>
            <Reveal index={index}>
              <PresentationCatalogCard item={item} compact />
            </Reveal>
          </li>
        ))}
      </ul>
    </Section>
  );
}
