import { useTranslations } from "next-intl";
import { Target } from "lucide-react";
import type { TitleSlideData } from "@/lib/presentations/types";
import { RichText } from "../RichText";
import { DECK_CARD } from "../slide-parts";

export function TitleSlide({ slide }: { slide: TitleSlideData }) {
  const t = useTranslations("deck.slides");
  return (
    <div className="flex flex-1 flex-col justify-center gap-6 py-4">
      <div className="flex flex-col items-start gap-4">
        {slide.kicker && (
          <p className="rounded-md bg-(--deck-hl) px-3 py-1 text-sm font-bold text-(--deck-ink)">
            <RichText text={slide.kicker} />
          </p>
        )}
        <h2 className="deck-display text-[clamp(2.25rem,6vw,4.25rem)] leading-[1.03] font-extrabold text-(--deck-ink)">
          <RichText text={slide.title} />
        </h2>
        <p className="max-w-[52ch] text-lg text-(--deck-muted)">
          <RichText text={slide.intro} />
        </p>
      </div>
      <section aria-labelledby={`${slide.id}-goals`} className={`${DECK_CARD} max-w-2xl p-5`}>
        <h3
          id={`${slide.id}-goals`}
          className="mb-3 flex items-center gap-2 text-sm font-extrabold tracking-wider text-(--deck-accent) uppercase"
        >
          <Target className="size-4" aria-hidden />
          {t("goals")}
        </h3>
        <ol className="flex flex-col gap-2">
          {slide.goals.map((goal, index) => (
            <li
              key={index}
              className="deck-enter flex gap-3"
              style={{ animationDelay: `${index * 90}ms` }}
            >
              <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg bg-(--deck-accent-soft) text-sm font-extrabold text-(--deck-accent)">
                {index + 1}
              </span>
              <span className="pt-0.5">
                <RichText text={goal} />
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
