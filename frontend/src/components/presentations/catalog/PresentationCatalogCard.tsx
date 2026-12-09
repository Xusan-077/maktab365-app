import {
  BookA,
  CalendarRange,
  ChartLine,
  CircleHelp,
  Crosshair,
  FlaskConical,
  GalleryHorizontalEnd,
  Layers,
  Shuffle,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { Link } from "@/lib/i18n/navigation";
import {
  cardSummary,
  featuredSlideTypes,
  type PresentationCard,
} from "@/lib/presentations/catalog";
import { plainText } from "@/lib/presentations/rich-text";
import type { SlideType } from "@/lib/presentations/types";
import { deckPath, presentationPath, ROUTES } from "@/lib/utils/routes";
import type { LocalizedText } from "@/types/i18n";
import "@/components/presentations/deck.css";

/** Kartada ko'rsatiladigan turlar (interaktivlar va test) ikonkalari. */
const TYPE_ICONS: Partial<Record<SlideType, LucideIcon>> = {
  graph: ChartLine,
  formulaLab: FlaskConical,
  hotspots: Crosshair,
  timeline: CalendarRange,
  flipcards: GalleryHorizontalEnd,
  match: Shuffle,
  glossary: BookA,
  quiz: CircleHelp,
};

const localized = (value: unknown, locale: Locale) =>
  value && typeof value === "object" && "uz" in value
    ? getLocalized(value as LocalizedText, locale)
    : "";

export interface PresentationCatalogCardProps {
  item: PresentationCard;
  /** Bosh sahifada qisqaroq (tavsifsiz). */
  compact?: boolean;
  /** `ustoz` — erkin mavzu taqdimoti panel ichidagi sahifada ochiladi. */
  base?: "ustoz";
}

/**
 * Katalog kartasi: tepada fan temasidagi «mini slayd» (slayd har doim yorug' qog'oz, `deck.css`),
 * ostida darslik (erkin mavzuda — fan), qisqa tavsif va sonlar. Butun karta — pleerga havola.
 */
export function PresentationCatalogCard({
  item,
  compact = false,
  base,
}: PresentationCatalogCardProps) {
  const t = useTranslations("presentationsCatalog");
  const locale = useLocale() as Locale;
  const subject = localized(item.subject_title ?? item.book?.subject?.title, locale);
  // Darslik mavzusi — darslik ichidagi pleerga; erkin mavzu — `/taqdimot/<id>` sahifasiga.
  const href =
    item.book && item.chapter_id
      ? presentationPath(item.book, item.chapter_id)
      : base === "ustoz"
        ? `${ROUTES.teacherPresentationCatalog}/${item.id}`
        : deckPath(item.id);
  const bookTitle = item.book ? localized(item.book.title, locale) : subject;
  const types = featuredSlideTypes(item.slide_types);
  const summary = compact ? "" : cardSummary(item.summary);
  const title = plainText(item.title || item.topic);

  return (
    <Link
      href={href}
      className="group border-border bg-surface focus-visible:ring-ring flex h-full flex-col overflow-hidden rounded-2xl border transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-1 hover:border-transparent hover:shadow-[0_18px_40px_-18px_rgb(15_23_42/0.35)] focus-visible:ring-4 focus-visible:outline-none motion-reduce:transition-none motion-reduce:hover:translate-y-0"
      data-testid="presentation-card"
    >
      {item.cover_url ? (
        // Tayyor HTML taqdimot: birinchi slayd rasmi (ommaviy saqlash, o'lchami ma'lum emas).
        // eslint-disable-next-line @next/next/no-img-element -- tashqi saqlash domeni
        <img
          src={item.cover_url}
          alt=""
          loading="lazy"
          decoding="async"
          className="bg-subtle aspect-[16/9] w-full object-cover transition-transform duration-300 group-hover:scale-[1.02] motion-reduce:transition-none"
          data-testid="presentation-card-cover"
        />
      ) : (
        <div
          className="deck relative aspect-[16/9] overflow-hidden px-5 pt-5"
          data-deck-theme={item.theme}
          style={{ background: "var(--deck-page)" }}
        >
          {/* Orqadagi ikki varaq — «bu bir nechta slayd» ishorasi; hover'da yoyiladi. */}
          <span
            aria-hidden
            className="absolute inset-x-9 top-3 bottom-0 rounded-t-xl transition-transform duration-300 group-hover:-translate-y-1.5 motion-reduce:transition-none"
            style={{ background: "var(--deck-accent-soft)" }}
          />
          <span
            aria-hidden
            className="absolute inset-x-7 top-4 bottom-0 rounded-t-xl border transition-transform duration-300 group-hover:-translate-y-0.5 motion-reduce:transition-none"
            style={{ background: "var(--deck-bg)", borderColor: "var(--deck-line)" }}
          />
          <div
            className="relative flex h-full flex-col rounded-t-xl border border-b-0 px-4 pt-4 pb-3 shadow-[0_8px_24px_-12px_rgb(15_23_42/0.25)] sm:px-5"
            style={{ background: "var(--deck-bg)", borderColor: "var(--deck-line)" }}
          >
            <span
              aria-hidden
              className="absolute top-4 bottom-3 left-0 w-1 rounded-r-full"
              style={{ background: "var(--deck-accent)" }}
            />
            <span
              className="truncate text-xs font-bold tracking-wide uppercase"
              style={{ color: "var(--deck-accent)" }}
            >
              {[t("card.grade", { grade: item.grade }), subject].filter(Boolean).join(" · ")}
            </span>
            <span
              className="mt-1.5 line-clamp-2 text-lg leading-snug font-extrabold text-balance sm:text-xl"
              style={{ color: "var(--deck-ink)", fontFamily: "var(--deck-display)" }}
            >
              {title}
            </span>
            {types.length > 0 && (
              <span className="mt-auto flex flex-wrap gap-1.5" aria-label={t("card.typesLabel")}>
                {types.slice(0, 5).map((type) => {
                  const Icon = TYPE_ICONS[type] ?? Sparkles;
                  return (
                    <span
                      key={type}
                      title={t(`types.${type}`)}
                      className="flex h-7 items-center gap-1 rounded-full px-2 text-[11px] font-semibold"
                      style={{ background: "var(--deck-accent-soft)", color: "var(--deck-accent)" }}
                    >
                      <Icon className="size-3.5" aria-hidden />
                      <span className="hidden min-[420px]:inline">{t(`types.${type}`)}</span>
                    </span>
                  );
                })}
              </span>
            )}
          </div>
        </div>
      )}

      <div className="flex flex-1 flex-col gap-2 p-4">
        {item.cover_url && (
          <p className="line-clamp-2 leading-snug font-bold text-balance">{title}</p>
        )}
        <p className="text-muted truncate text-sm">
          {bookTitle}
          {item.chapter_title && item.chapter_title !== item.title && ` · ${item.chapter_title}`}
        </p>
        {summary && <p className="line-clamp-2 text-[0.9375rem] text-pretty">{summary}</p>}
        <p className="text-muted mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-sm">
          <span className="inline-flex items-center gap-1">
            <Layers className="size-4" aria-hidden />
            {t("card.slides", { count: item.slide_count })}
          </span>
          {item.interactive_count > 0 && (
            <span className="inline-flex items-center gap-1">
              <Sparkles className="size-4" aria-hidden />
              {t("card.interactive", { count: item.interactive_count })}
            </span>
          )}
          {item.quiz_questions > 0 && (
            <span className="inline-flex items-center gap-1">
              <CircleHelp className="size-4" aria-hidden />
              {t("card.questions", { count: item.quiz_questions })}
            </span>
          )}
        </p>
      </div>
    </Link>
  );
}

/** Yuklanish paytida: karta bilan bir xil o'lcham (layout sakramaydi). */
export function PresentationCatalogCardSkeleton() {
  return (
    <div
      className="border-border bg-surface flex flex-col overflow-hidden rounded-2xl border"
      aria-hidden
    >
      <div className="bg-subtle aspect-[16/9] animate-pulse" />
      <div className="flex flex-col gap-2 p-4">
        <div className="bg-subtle h-4 w-2/3 animate-pulse rounded" />
        <div className="bg-subtle h-4 w-full animate-pulse rounded" />
        <div className="bg-subtle h-4 w-1/2 animate-pulse rounded" />
      </div>
    </div>
  );
}
