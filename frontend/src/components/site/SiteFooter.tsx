import { ArrowUp, Send } from "lucide-react";
import { useTranslations } from "next-intl";
import { Logo } from "@/components/layout/Logo";
import { SeasonDecor } from "@/components/season/SeasonDecor";
import { buttonVariants } from "@/components/ui/Button";
import { TELEGRAM_BOT_USERNAME } from "@/lib/auth/config";
import { Link } from "@/lib/i18n/navigation";
import { ROUTES, gradePath } from "@/lib/utils/routes";
import { GRADES } from "@/types/catalog";

/** `new Date()` prerender'da ishlatilmaydi — yil qo'lda yangilanadi. */
export const COPYRIGHT_YEAR = 2026;

const linkClasses =
  "text-muted hover:text-foreground flex min-h-11 items-center rounded-md text-sm transition-colors sm:min-h-9";
const headingClasses = "text-xs font-semibold";

/** Barcha ochiq sahifalarda bir xil: brend + 3 ustun, pastda © va huquqiy havolalar. */
export function SiteFooter({ showPresentations = true }: { showPresentations?: boolean }) {
  const t = useTranslations("site.footer");
  const tn = useTranslations("nav");
  const telegramHref = TELEGRAM_BOT_USERNAME ? `https://t.me/${TELEGRAM_BOT_USERNAME}` : null;

  return (
    <footer className="present:hidden print:hidden">
      <SeasonDecor kind="footer" className="-mb-px block aspect-[1440/208] min-h-28 w-full" />
      <div className="bg-footer-bg">
        <div className="max-w-site mx-auto grid grid-cols-2 gap-x-6 gap-y-10 px-4 pt-12 pb-10 sm:px-8 lg:grid-cols-[1.4fr_1fr_1.2fr_1fr] lg:gap-x-12">
          <div className="col-span-2 flex flex-col items-start gap-4 lg:col-span-1">
            <Logo height={28} />
            <p className="text-muted max-w-[21rem] text-sm leading-relaxed">{t("tagline")}</p>
            {telegramHref && (
              <a
                href={telegramHref}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ variant: "secondary", className: "gap-2" })}
              >
                <Send className="size-4" aria-hidden />
                {t("telegram")}
              </a>
            )}
          </div>

          <nav aria-labelledby="site-footer-pages" className="flex flex-col gap-1">
            <span id="site-footer-pages" className={`${headingClasses} mb-2`}>
              {t("pages")}
            </span>
            <Link href={ROUTES.textbooks} className={linkClasses}>
              {t("textbooks")}
            </Link>
            {showPresentations && (
              <Link href={ROUTES.presentations} className={linkClasses}>
                {tn("presentations")}
              </Link>
            )}
            <Link href={ROUTES.games} className={linkClasses}>
              {tn("games")}
            </Link>
            <Link href={ROUTES.about} className={linkClasses}>
              {t("about")}
            </Link>
          </nav>

          <nav
            aria-labelledby="site-footer-grades"
            className="col-span-2 flex flex-col gap-3 lg:col-span-1"
          >
            <span id="site-footer-grades" className={headingClasses}>
              {t("grades")}
            </span>
            <ul className="grid grid-cols-6 gap-2 sm:grid-cols-4">
              {/* mobilda 6 ustun: 11 ta sinf 2 qatorga sig'adi, har tugma ≥44px */}
              {GRADES.map((grade) => (
                <li key={grade}>
                  <Link
                    href={gradePath(grade)}
                    className="border-input-border text-muted hover:text-foreground hover:bg-subtle flex h-11 items-center justify-center rounded-lg border text-sm tabular-nums transition-colors"
                  >
                    {grade}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-labelledby="site-footer-help" className="flex flex-col gap-1">
            <span id="site-footer-help" className={`${headingClasses} mb-2`}>
              {t("help")}
            </span>
            <Link href={ROUTES.help} className={linkClasses}>
              {t("helpCenter")}
            </Link>
            <Link href={ROUTES.contact} className={linkClasses}>
              {t("contact")}
            </Link>
            <Link href={ROUTES.terms} className={linkClasses}>
              {t("terms")}
            </Link>
            <Link href={ROUTES.privacy} className={linkClasses}>
              {t("privacy")}
            </Link>
          </nav>
        </div>

        <div className="border-border border-t">
          <div className="max-w-site text-faint mx-auto flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-4 text-sm sm:px-8">
            <p>{t("copyright", { year: COPYRIGHT_YEAR })}</p>
            <a
              href="#"
              className="hover:text-foreground flex min-h-11 items-center gap-1.5 rounded-md transition-colors sm:min-h-9"
            >
              <ArrowUp className="size-4" aria-hidden />
              {t("top")}
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
