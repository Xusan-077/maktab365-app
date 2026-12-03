import { useTranslations } from "next-intl";
import { ArrowRight, CheckCircle2, Dumbbell } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "@/lib/i18n/navigation";
import { safeLink } from "@/lib/presentations/links";
import type { ProgressSummary } from "@/lib/presentations/progress";
import type { GoodbyeSlideData } from "@/lib/presentations/types";
import { RichText } from "../RichText";
import { DECK_BUTTON_GHOST, DECK_BUTTON_PRIMARY, DECK_CARD } from "../slide-parts";

/**
 * Sayt yo'li (`/…`) — ichki havola (til prefiksi bilan), `https://` — yangi oynada.
 * Boshqa sxema (`javascript:`, `data:`, `//…`, `/\…`) — havola chizilmaydi (`safeLink`).
 */
function DeckLink({
  href,
  className,
  children,
}: {
  href: string;
  className: string;
  children: ReactNode;
}) {
  const link = safeLink(href);
  if (!link) return null;
  if (link.kind === "internal") {
    return (
      <Link href={link.href} className={className}>
        {children}
      </Link>
    );
  }
  return (
    <a href={link.href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}

export function GoodbyeSlide({
  slide,
  summary,
}: {
  slide: GoodbyeSlideData;
  summary?: ProgressSummary;
}) {
  const t = useTranslations("deck.slides");
  return (
    <div className="flex flex-1 flex-col justify-center gap-6 py-2">
      <h2 className="deck-display text-[clamp(1.75rem,4vw,3rem)] leading-tight font-extrabold text-(--deck-ink)">
        <RichText text={slide.farewell} />
      </h2>
      <section aria-labelledby={`${slide.id}-summary`} className={`${DECK_CARD} p-5`}>
        <h3
          id={`${slide.id}-summary`}
          className="mb-3 text-sm font-extrabold tracking-wider text-(--deck-accent) uppercase"
        >
          {t("summary")}
        </h3>
        <ul className="flex flex-col gap-2">
          {slide.summary.map((line, index) => (
            <li
              key={index}
              className="deck-enter flex gap-3"
              style={{ animationDelay: `${index * 90}ms` }}
            >
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-(--deck-good)" aria-hidden />
              <RichText text={line} />
            </li>
          ))}
        </ul>
      </section>
      {summary && (
        <p className="text-sm text-(--deck-muted)" data-testid="deck-summary">
          {t("viewed", { viewed: summary.viewed, total: summary.total })}
          {summary.quizTotal > 0 &&
            ` · ${t("quizTotal", { score: summary.quizScore, total: summary.quizTotal })}`}
        </p>
      )}
      {(slide.practice_link || slide.next_topic_link) && (
        <div className="flex flex-wrap gap-3">
          {slide.practice_link && (
            <DeckLink href={slide.practice_link} className={DECK_BUTTON_GHOST}>
              <Dumbbell className="size-4" aria-hidden />
              {t("practice")}
            </DeckLink>
          )}
          {slide.next_topic_link && (
            <DeckLink href={slide.next_topic_link} className={DECK_BUTTON_PRIMARY}>
              {t("nextTopic")}
              <ArrowRight className="size-4" aria-hidden />
            </DeckLink>
          )}
        </div>
      )}
    </div>
  );
}
