import type { ReactNode } from "react";
import { partSuffix, type DeckPage } from "@/lib/template-decks/split";

/** Slayd sarlavhasi (`h2`; sahifaning `h1` i — pleer sarlavhasidagi mavzu nomi). */
export function SlideHeading({ children, part }: { children: ReactNode; part: DeckPage["part"] }) {
  return (
    <h2 className="td-heading">
      {children}
      {partSuffix(part)}
    </h2>
  );
}

/** Ro'yxat bandi uchun raqamli belgi. */
export function NumberMarker({ n }: { n: number }) {
  return (
    <span className="td-marker" aria-hidden="true">
      {n}
    </span>
  );
}
