import type { CompareSlideData } from "@/lib/presentations/types";
import { RichText } from "../RichText";
import { SlideHeading } from "../slide-parts";

/** Ikki ustunli taqqoslash: jadval (mobilda ham — qatorlar qisqa, ≤ 6). */
export function CompareSlide({ slide }: { slide: CompareSlideData }) {
  const labelled = slide.rows.some((row) => row.label);
  return (
    <div className="flex flex-col gap-5">
      <SlideHeading text={slide.heading} />
      <div className="overflow-x-auto rounded-2xl border border-(--deck-line) bg-(--deck-surface)">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr>
              {labelled && <td className="w-1/5" />}
              <th
                scope="col"
                className="deck-display w-2/5 bg-(--deck-ca) px-4 py-3 text-lg font-extrabold text-(--deck-on-accent)"
              >
                <RichText text={slide.left_title} />
              </th>
              <th
                scope="col"
                className="deck-display w-2/5 bg-(--deck-cb) px-4 py-3 text-lg font-extrabold text-(--deck-on-accent)"
              >
                <RichText text={slide.right_title} />
              </th>
            </tr>
          </thead>
          <tbody>
            {slide.rows.map((row, index) => (
              <tr
                key={index}
                className="deck-enter border-t border-(--deck-line)"
                style={{ animationDelay: `${index * 80}ms` }}
              >
                {labelled && (
                  <th
                    scope="row"
                    className="px-4 py-3 align-top text-sm font-bold text-(--deck-muted)"
                  >
                    {row.label && <RichText text={row.label} />}
                  </th>
                )}
                <td className="px-4 py-3 align-top">
                  <RichText text={row.left} />
                </td>
                <td className="border-l border-(--deck-line) px-4 py-3 align-top">
                  <RichText text={row.right} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
