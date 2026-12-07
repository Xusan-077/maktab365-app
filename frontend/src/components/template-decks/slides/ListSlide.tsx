import type { ReactNode } from "react";
import type { DeckPage } from "@/lib/template-decks/split";
import { NumberMarker, SlideHeading } from "./parts";

/** Reja, bandlar va xulosa slaydlari uchun umumiy raqamli ro'yxat. */
export function ListSlide({
  heading,
  items,
  page,
  eyebrow,
}: {
  heading: ReactNode;
  items: string[];
  page: DeckPage;
  eyebrow?: ReactNode;
}) {
  return (
    <div className="td-content td-enter">
      <div>
        {eyebrow && <p className="td-eyebrow">{eyebrow}</p>}
        <SlideHeading part={page.part}>{heading}</SlideHeading>
      </div>
      <ol className="td-list">
        {items.map((item, index) => (
          <li key={`${page.offset + index}`} className="td-item">
            <NumberMarker n={page.offset + index + 1} />
            <span className="td-text td-large">{item}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
