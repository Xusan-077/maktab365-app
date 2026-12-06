"use client";

import "katex/dist/katex.min.css";
import "./slide-enter.css";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { deckPhoto } from "@/lib/presentation-demo/collage";
import type { Deck } from "@/lib/presentation-demo/types";
import { SlideBackground } from "./backgrounds/SlideBackground";
import { SlideRenderer } from "./SlideRenderer";
import { ViewerShell } from "./ViewerShell";

export interface PresentationViewerProps {
  deck: Deck;
}

/**
 * JSON taqdimot ko'rgichi: qobiq, panel va klaviatura — `ViewerShell` (HTML taqdimot bilan bir xil).
 * Fon — fanning o'z shabloni, interaktiv (kursor, bosish, slayd almashishi); slayd kontenti statik.
 */
export function PresentationViewer({ deck }: PresentationViewerProps) {
  const photo = useMemo(() => deckPhoto(deck), [deck]);

  const count = deck.slides.length;
  const [index, setIndex] = useState(0);
  const transitionToken = useRef(0);
  const entry = deck.slides[index];
  const layout = entry.status === "ok" ? entry.slide.layout : entry.layout;

  /**
   * Slayd almashishi View Transition ichida: bir xil nomli elementlar (sarlavha, kartalar, rasm —
   * `slide-enter.css`) eski joyidan yangisiga ko'chadi. `data-pd-vt` — yo'nalish (juftsiz elementlar shu
   * tomondan kiradi) va CSS qoidalarini faqat shu o'tishga bog'laydi. API yo'q yoki reduced-motion — darhol.
   */
  const go = useCallback(
    (target: number) => {
      if (target === index) return;
      const update = () => setIndex(target);
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (typeof document.startViewTransition !== "function" || reduced) {
        update();
        return;
      }
      const root = document.documentElement;
      root.dataset.pdVt = target > index ? "next" : "prev";
      const transition = document.startViewTransition(() => flushSync(update));
      // Tez bosishda oldingi o'tish to'xtatiladi — `ready` rad etiladi, bu xato emas.
      transition.ready.catch(() => undefined);
      const token = ++transitionToken.current;
      void transition.finished
        .catch(() => undefined)
        .finally(() => {
          // Faqat oxirgi o'tish tugaganda: tez bosishda keyingisining belgisini o'chirib yubormaylik.
          if (token === transitionToken.current) delete root.dataset.pdVt;
        });
    },
    [index],
  );

  // Noma'lum/buzilgan slaydlar: konsolda ham ogohlantirish (slaydda — `SlideWarning`).
  useEffect(() => {
    deck.slides.forEach((slide, position) => {
      if (slide.status === "unknown") {
        console.warn(`[presentation] ${position + 1}-slayd: noma'lum layout «${slide.layout}»`);
      } else if (slide.status === "invalid") {
        console.warn(
          `[presentation] ${position + 1}-slayd («${slide.layout}»): xato maydonlar — ${slide.problems.join(", ")}`,
        );
      }
    });
  }, [deck]);

  return (
    <ViewerShell title={deck.title} theme={deck.theme} count={count} index={index} onGo={go}>
      <SlideBackground theme={deck.theme} layout={layout} index={index} photo={photo} />
      <div key={index} className="pd-slide contents">
        <SlideRenderer entry={entry} />
      </div>
    </ViewerShell>
  );
}
