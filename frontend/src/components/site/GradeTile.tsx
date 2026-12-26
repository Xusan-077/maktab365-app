import { useTranslations } from "next-intl";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { gradePath } from "@/lib/utils/routes";

export interface GradeTileProps {
  grade: number;
  /** Shu sinfdagi nashr qilingan kitoblar soni; `0` — "Tez orada" (kulrang, havolasiz); berilmasa ko'rsatilmaydi. */
  bookCount?: number;
  /** `tile` — katta kartochka (bosh sahifa); `button` — 44×44 raqam tugmasi (hero). */
  variant?: "tile" | "button";
  href?: string;
  className?: string;
}

export function GradeTile({
  grade,
  bookCount,
  variant = "tile",
  href = gradePath(grade),
  className,
}: GradeTileProps) {
  const t = useTranslations("site");

  if (variant === "button") {
    // Kitobi yo'q sinf: bo'sh katalogga olib bormaydi.
    if (bookCount === 0) {
      return (
        <span
          aria-label={t("gradeSoonLabel", { grade })}
          title={t("comingSoon")}
          data-testid="grade-button-soon"
          className={cn(
            "border-border bg-subtle text-muted flex size-11 cursor-not-allowed items-center justify-center rounded-xl border border-dashed text-base font-bold",
            className,
          )}
        >
          {grade}
        </span>
      );
    }
    return (
      <Link
        href={href}
        prefetch={false}
        aria-label={t("gradeLabel", { grade })}
        className={cn(
          "bg-field border-input-border text-foreground hover:bg-subtle flex size-11 items-center justify-center rounded-lg border text-sm font-medium transition-colors",
          className,
        )}
      >
        {grade}
      </Link>
    );
  }

  const tileClass = "flex flex-col gap-3.5 rounded-2xl border p-5";

  // Kitobi yo'q sinf: bosiladigan emas (bo'sh katalogga olib bormaydi), kulrang.
  if (bookCount === 0) {
    return (
      <div
        data-testid="grade-tile-soon"
        className={cn(tileClass, "border-border bg-subtle text-muted", className)}
      >
        <span className="flex items-baseline gap-1.5">
          <span className="text-4xl leading-none font-light tracking-[-0.035em]">{grade}</span>
          <span className="text-[0.9375rem] font-semibold">{t("gradeWord")}</span>
        </span>
        <span className="text-sm">{t("comingSoon")}</span>
      </div>
    );
  }

  return (
    <Link
      href={href}
      prefetch={false}
      className={cn(
        tileClass,
        "border-border bg-surface text-foreground hover:bg-subtle transition-colors",
        className,
      )}
    >
      <span className="flex items-baseline gap-1.5">
        <span className={cn("text-4xl leading-none font-light tracking-[-0.035em]")}>{grade}</span>
        <span className="text-muted text-sm">{t("gradeWord")}</span>
      </span>
      {bookCount !== undefined && (
        <span className="text-muted text-sm">{t("bookCount", { count: bookCount })}</span>
      )}
    </Link>
  );
}
