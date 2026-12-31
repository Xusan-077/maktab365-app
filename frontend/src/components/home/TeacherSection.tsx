import { useTranslations } from "next-intl";
import { Section, sectionLinkClass } from "@/components/ui/Section";
import { Link } from "@/lib/i18n/navigation";
import { ROUTES } from "@/lib/utils/routes";
import { JoinButton } from "./JoinButton";
import { TeacherShowcase } from "./TeacherShowcase";

/** Ustoz imkoniyatlari. */
export function TeacherSection() {
  const t = useTranslations("home.teacher");

  return (
    <Section id="home-teacher" centered title={t("title")} description={t("lead")}>
      <div className="mx-auto flex max-w-5xl flex-col items-center gap-10">
        <TeacherShowcase />
        <div className="flex flex-wrap items-center justify-center gap-5">
          <JoinButton role="teacher" join={t("join")} panel={t("panel")} />
          <Link href={ROUTES.presentations} className={sectionLinkClass}>
            {t("all")}
          </Link>
        </div>
      </div>
    </Section>
  );
}
