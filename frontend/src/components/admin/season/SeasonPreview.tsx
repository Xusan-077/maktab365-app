import { useTranslations } from "next-intl";
import { SeasonDecor } from "@/components/season/SeasonDecor";
import { SeasonProvider } from "@/components/season/SeasonProvider";
import { SeasonScene } from "@/components/season/SeasonScene";
import { buttonVariants } from "@/components/ui/Button";
import type { Season } from "@/lib/season/season";

/** Ochiq saytning kichik namunasi: haqiqiy mavsum tokenlari va manzarasi bilan (bosilmaydi). */
export function SeasonPreview({
  season,
  theme,
  effects,
}: {
  season: Season;
  theme: "light" | "dark";
  effects: boolean;
}) {
  const t = useTranslations("admin.season");
  return (
    <SeasonProvider season={season} zone="full">
      <figure className="flex min-w-0 flex-col gap-2">
        <figcaption className="text-muted text-sm">{t(`themes.${theme}`)}</figcaption>
        <div
          inert
          data-season-preview={season}
          data-preview-theme={theme}
          data-testid={`season-preview-${theme}`}
          className="bg-background text-foreground border-border overflow-hidden rounded-2xl border"
        >
          <div className="relative px-4 pt-4 pb-36">
            <SeasonScene season={season} effects={effects} className="top-0" />
            <div className="border-border bg-background relative flex items-center justify-between rounded-md border px-3 py-2 text-sm font-semibold">
              <SeasonDecor kind="navbar" />
              {t("preview.brand")}
              <span className="bg-brand-soft text-brand-text rounded-md px-2 py-1 text-xs">
                {t("preview.nav")}
              </span>
            </div>
            <div className="relative flex flex-col items-center gap-3 pt-8 text-center">
              <p className="text-2xl font-medium tracking-tight">{t("preview.title")}</p>
              <p className="text-muted text-sm">{t("preview.text")}</p>
              <span className={buttonVariants()}>{t("preview.button")}</span>
            </div>
          </div>
          <div className="p-4">
            <div className="border-border bg-surface relative flex flex-col gap-1 rounded-xl border p-4 text-sm">
              <SeasonDecor kind="card" />
              <span className="font-semibold">{t("preview.card")}</span>
              <span className="text-muted">{t("preview.cardText")}</span>
              <span className="text-link font-medium">{t("preview.link")}</span>
            </div>
          </div>
          <div className="bg-footer-bg text-muted px-4 py-3 text-xs">{t("preview.footer")}</div>
        </div>
      </figure>
    </SeasonProvider>
  );
}
