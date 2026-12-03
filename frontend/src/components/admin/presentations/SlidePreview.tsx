"use client";

import "katex/dist/katex.min.css";
import "@/components/presentations/deck.css";
import { Component, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { DeckSlide } from "@/components/presentations/DeckSlide";
import type { PresentationTheme, Slide } from "@/lib/presentations/types";

interface BoundaryProps {
  resetKey: string;
  fallback: ReactNode;
  children: ReactNode;
}

/** Chala slayd (bo'sh rasm manzili va h.k.) ko'rinishni yiqitmasin: keyingi tahrirda qayta urinadi. */
class PreviewBoundary extends Component<BoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidUpdate(previous: BoundaryProps) {
    if (this.state.failed && previous.resetKey !== this.props.resetKey) {
      this.setState({ failed: false });
    }
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** Slayd o'quvchi ko'rinishida (pleer bilan bir xil tema va «qog'oz»). */
export function SlidePreview({ slide, theme }: { slide: Slide; theme: PresentationTheme }) {
  const t = useTranslations("deckEditor.form");
  return (
    <section aria-label={t("preview")} className="flex flex-col gap-2">
      <p className="text-muted text-sm">{t("previewHint")}</p>
      <div
        className="deck rounded-2xl bg-(--deck-page) p-3 text-(--deck-ink)"
        data-deck-theme={theme}
        data-testid="slide-preview"
      >
        <div className="deck-paper flex min-h-[26rem] flex-col overflow-auto rounded-xl border border-(--deck-ink)/10 bg-(--deck-bg) px-5 py-6">
          <PreviewBoundary
            resetKey={JSON.stringify(slide)}
            fallback={<p className="m-auto text-(--deck-muted)">{t("previewUnavailable")}</p>}
          >
            <DeckSlide slide={slide} />
          </PreviewBoundary>
        </div>
      </div>
    </section>
  );
}
