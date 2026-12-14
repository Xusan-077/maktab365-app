import { useTranslations } from "next-intl";
import { PresentationCatalogCard } from "@/components/presentations/catalog/PresentationCatalogCard";
import { Section, sectionLinkClass } from "@/components/ui/Section";
import { Link } from "@/lib/i18n/navigation";
import type { PresentationCard } from "@/lib/presentations/catalog";
import { ROUTES } from "@/lib/utils/routes";
import { JoinButton } from "./JoinButton";
import { TeacherShowcase } from "./TeacherShowcase";

/** Ustoz imkoniyatlari; taqdimotlar yetarli bo'lsa (`items`) ochiq katalogdan namunalar. */
export function TeacherSection({ items }: { items: PresentationCard[] }) {
  const t = useTranslations("home.teacher");

  return (
    <Section id="home-teacher" centered title={t("title")} description={t("lead")}>
      <div className="mx-auto flex max-w-5xl flex-col items-center gap-10">
        <TeacherShowcase />
        {items.length > 0 && (
          <ul className="grid w-full max-w-2xl gap-4 sm:grid-cols-2">
            {items.slice(0, 2).map((item) => (
              <li key={item.id}>
                <PresentationCatalogCard item={item} compact />
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap items-center justify-center gap-5">
          <JoinButton join={t("join")} panel={t("panel")} />
          {items.length > 0 && (
            <Link href={ROUTES.presentations} className={sectionLinkClass}>
              {t("all")}
            </Link>
          )}
        </div>
      </div>
    </Section>
  );
}
