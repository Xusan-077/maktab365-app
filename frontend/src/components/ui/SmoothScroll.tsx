"use client";

import { animate, type AnimationPlaybackControls } from "framer-motion";
import { useEffect } from "react";

const EASE = [0.16, 1, 0.3, 1] as const;
const CANCEL_EVENTS = ["wheel", "touchstart", "keydown"] as const;

/**
 * Sahifa ichidagi `#anchor` havolalarida (va `#` — «Yuqoriga») yumshoq aylantirish: motion `animate`.
 * Foydalanuvchi g'ildirak/teginish/klaviatura bilan aralashsa to'xtaydi; `prefers-reduced-motion` da o'chiq.
 */
export function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let controls: AnimationPlaybackControls | undefined;
    const stop = () => controls?.stop();

    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
      if (!link) return;
      const id = decodeURIComponent(link.getAttribute("href")!.slice(1));
      const target = id ? document.getElementById(id) : document.body;
      if (!target) return;

      event.preventDefault();
      const offset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      const top = id ? target.getBoundingClientRect().top + window.scrollY - offset : 0;
      stop();
      controls = animate(window.scrollY, top, {
        duration: 0.8,
        ease: EASE,
        onUpdate: (value) => window.scrollTo(0, value),
      });
      history.replaceState(
        null,
        "",
        id ? `#${id}` : window.location.pathname + window.location.search,
      );
    };

    document.addEventListener("click", onClick);
    for (const name of CANCEL_EVENTS) window.addEventListener(name, stop, { passive: true });
    return () => {
      stop();
      document.removeEventListener("click", onClick);
      for (const name of CANCEL_EVENTS) window.removeEventListener(name, stop);
    };
  }, []);

  return null;
}
