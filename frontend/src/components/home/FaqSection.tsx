import { useTranslations } from "next-intl";
import { Accordion } from "@/components/ui/Accordion";
import { Section } from "@/components/ui/Section";

const FAQ_KEYS = [
  "free",
  "account",
  "phone",
  "languages",
  "games",
  "offline",
  "download",
  "teacher",
  "error",
  "data",
] as const;

export function FaqSection() {
  const t = useTranslations("home.faq");
  return (
    <Section id="faq" title={t("title")} className="py-8 lg:py-12">
      <div className="max-w-3xl">
        <Accordion
          exclusiveName="faq"
          items={FAQ_KEYS.map((key) => ({
            id: key,
            title: t(`items.${key}.q`),
            content: t(`items.${key}.a`),
          }))}
        />
      </div>
    </Section>
  );
}
