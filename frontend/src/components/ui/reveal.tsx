"use client";

import { useSyncExternalStore, type ComponentProps } from "react";
import { m, useReducedMotion } from "framer-motion";

const EASE = [0.22, 1, 0.36, 1] as const;
const EASE_LARGE = [0.16, 1, 0.3, 1] as const;
/** Ketma-ket elementlar: qadam 0.1 s, jami kechikish 0.5 s dan oshmaydi. */
const STEP = 0.1;
const MAX_DELAY = 0.5;

const MOBILE_QUERY = "(max-width: 767px)";
const mobileQuery = () => (typeof matchMedia === "function" ? matchMedia(MOBILE_QUERY) : null);
const subscribeMobile = (notify: () => void) => {
  const query = mobileQuery();
  query?.addEventListener("change", notify);
  return () => query?.removeEventListener("change", notify);
};
const isMobile = () => mobileQuery()?.matches ?? false;

export interface RevealProps extends Omit<ComponentProps<typeof m.div>, "initial" | "whileInView"> {
  /** Ketma-ket elementdagi tartib raqami: `delay = min(index × 0.1, 0.5)`. */
  index?: number;
  /** Katta elementlar (hero, panel): sekinroq va balandroq. */
  large?: boolean;
  /** Sahifa ochilishi bilan (ekranga kirishni kutmasdan). */
  immediate?: boolean;
}

/**
 * Yagona paydo bo'lish animatsiyasi: opacity + y + blur. `prefers-reduced-motion` da faqat fade,
 * mobilda blur 4px (performance). Bounce/spring yo'q.
 */
export function Reveal({
  index = 0,
  large = false,
  immediate = false,
  transition,
  ...props
}: RevealProps) {
  const reduced = useReducedMotion();
  const mobile = useSyncExternalStore(subscribeMobile, isMobile, () => false);
  const distance = large ? 18 : 14;
  const blur = mobile ? "blur(4px)" : "blur(8px)";
  const delay = Math.min(index * STEP, MAX_DELAY);

  const hidden = reduced ? { opacity: 0 } : { opacity: 0, y: distance, filter: blur };
  // Server `prefers-reduced-motion` ni bilmaydi va HTML'ga blur/y yozadi: ular doim nolga qaytariladi,
  // aks holda shu sozlamali foydalanuvchida matn xira qolib ketadi.
  const shown = { opacity: 1, y: 0, filter: "blur(0px)" };

  return (
    <m.div
      initial={hidden}
      {...(immediate ? { animate: shown } : { whileInView: shown })}
      viewport={{ once: true, margin: "-10%" }}
      transition={
        transition ?? {
          duration: reduced ? 0.4 : large ? 1 : 0.75,
          delay,
          ease: large ? EASE_LARGE : EASE,
          ...(reduced && { y: { duration: 0 }, filter: { duration: 0 } }),
        }
      }
      {...props}
    />
  );
}
