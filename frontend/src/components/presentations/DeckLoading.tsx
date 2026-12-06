import type { CSSProperties } from "react";
import { useTranslations } from "next-intl";

/**
 * «Taqdimot yuklanmoqda»: slaydlar dastasi (oldingi karta chetga uchib, dasta orqasiga o'tadi),
 * sakrovchi nuqtalar. Animatsiyalar `deck.css` da (`.deck-loader*`), `prefers-reduced-motion` da
 * harakatsiz dasta. `.deck[data-deck-theme]` ichida ishlatiladi (fan rangi).
 */
export function DeckLoading() {
  const t = useTranslations("deck");
  return (
    <>
      <div aria-hidden className="deck-loader mt-8 mb-4">
        {/* DOM tartibi: oxirgisi (stack 0) — eng oldingi karta. */}
        {[2, 1, 0].map((stack) => (
          <div
            key={stack}
            className="deck-loader-card"
            style={{ "--stack": stack } as CSSProperties}
          >
            <span className="deck-loader-bar" />
            <span className="deck-loader-line" />
            <span className="deck-loader-line" />
            <span className="deck-loader-line" />
          </div>
        ))}
      </div>
      <p className="flex items-baseline text-lg font-bold text-(--deck-ink)">
        {t("preparing")}
        <span aria-hidden className="deck-loader-dots">
          <span />
          <span />
          <span />
        </span>
      </p>
      <p className="-mt-2 max-w-md text-center text-sm text-(--deck-muted)">{t("preparingHint")}</p>
    </>
  );
}
