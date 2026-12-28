import { useLocale, useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/Button";
import { Reveal } from "@/components/ui/reveal";
import { Link } from "@/lib/i18n/navigation";
import type { Locale } from "@/lib/i18n/config";
import { formatDate } from "@/lib/utils/format-date";
import { ROUTES } from "@/lib/utils/routes";
import { Breadcrumbs } from "./Breadcrumbs";

export type LegalKind = "terms" | "privacy";

const SECTIONS = {
  privacy: [
    "collect",
    "use",
    "device",
    "cookies",
    "analytics",
    "sharing",
    "retention",
    "rights",
    "children",
    "security",
    "changes",
  ],
  terms: [
    "acceptance",
    "service",
    "accounts",
    "rules",
    "content",
    "availability",
    "liability",
    "changes",
    "governing",
  ],
} as const satisfies Record<LegalKind, readonly string[]>;

/** Matn bloki: bo'sh qator bilan ajratilgan xatboshilar; `- ` bilan boshlangan bloklar — ro'yxat. */
function LegalBody({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/).map((block) => block.trim());
  return (
    <>
      {blocks.filter(Boolean).map((block, index) => {
        const lines = block.split("\n");
        return lines.every((line) => line.startsWith("- ")) ? (
          <ul key={index} className="flex list-disc flex-col gap-2 pl-5">
            {lines.map((line, i) => (
              <li key={i}>{line.slice(2)}</li>
            ))}
          </ul>
        ) : (
          <p key={index}>{block}</p>
        );
      })}
    </>
  );
}

/**
 * Huquqiy hujjat (Foydalanish shartlari, Maxfiylik siyosati): sarlavha, yangilangan sana, mazmun
 * (lg+ da yopishqoq), raqamlangan bo'limlar, oxirida aloqa kartasi. Matn `legal.<kind>.*` da.
 */
export function LegalPage({ kind }: { kind: LegalKind }) {
  const t = useTranslations("legal");
  const tn = useTranslations("nav");
  const locale = useLocale() as Locale;
  const keys = SECTIONS[kind];
  const updated = t(`${kind}.updatedDate`);

  return (
    <div className="max-w-site mx-auto flex flex-col gap-10 px-4 py-12 sm:px-8 lg:py-20">
      <Reveal immediate className="flex max-w-3xl flex-col gap-4">
        <Breadcrumbs
          items={[{ label: tn("home"), href: ROUTES.home }, { label: t(`${kind}.title`) }]}
        />
        <h1 className="text-3xl font-medium tracking-tight sm:text-4xl">{t(`${kind}.title`)}</h1>
        <p className="text-muted text-sm leading-relaxed sm:text-base">{t(`${kind}.intro`)}</p>
        <p className="text-faint text-sm">
          {t("updated")}: <time dateTime={updated}>{formatDate(updated, locale, "date")}</time>
        </p>
      </Reveal>

      <div className="grid items-start gap-10 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-16">
        <nav
          aria-labelledby="legal-toc"
          className="border-border bg-surface rounded-2xl border p-5 lg:sticky lg:top-24 lg:border-0 lg:bg-transparent lg:p-0"
        >
          <p id="legal-toc" className="mb-3 text-xs font-semibold">
            {t("toc")}
          </p>
          <ol className="flex flex-col gap-0.5">
            {keys.map((key, index) => (
              <li key={key}>
                <a
                  href={`#${key}`}
                  className="text-muted hover:text-foreground hover:bg-subtle flex min-h-9 items-center gap-2 rounded-md px-2 text-sm transition-colors lg:-mx-2"
                >
                  <span className="w-5 shrink-0 tabular-nums">{index + 1}.</span>
                  {t(`${kind}.sections.${key}.title`)}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="flex max-w-[70ch] min-w-0 flex-col gap-10">
          {keys.map((key, index) => (
            <section
              key={key}
              id={key}
              aria-labelledby={`${key}-title`}
              className="flex flex-col gap-4"
            >
              <h2 id={`${key}-title`} className="text-xl font-medium tracking-tight sm:text-2xl">
                <span className="text-faint mr-2 tabular-nums">{index + 1}.</span>
                {t(`${kind}.sections.${key}.title`)}
              </h2>
              <div className="text-muted flex flex-col gap-3 text-sm leading-relaxed sm:text-base">
                <LegalBody text={t(`${kind}.sections.${key}.body`)} />
              </div>
            </section>
          ))}

          <aside className="border-border bg-surface flex flex-col items-start gap-3 rounded-2xl border p-6">
            <h2 className="text-lg font-medium tracking-tight">{t("contactTitle")}</h2>
            <p className="text-muted text-sm">{t("contactText")}</p>
            <Link href={ROUTES.help} className={buttonVariants({ variant: "secondary" })}>
              {t("contactCta")}
            </Link>
          </aside>
        </div>
      </div>
    </div>
  );
}
