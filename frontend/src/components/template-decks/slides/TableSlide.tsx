import type { SlideOf } from "@/lib/template-decks/schema";
import type { DeckPage } from "@/lib/template-decks/split";
import { SlideHeading } from "./parts";

export function TableSlide({ slide, page }: { slide: SlideOf<"table">; page: DeckPage }) {
  return (
    <div className="td-content td-enter">
      <SlideHeading part={page.part}>{slide.title}</SlideHeading>
      <div
        style={{ flex: 1, minHeight: 0, overflow: "auto", display: "flex", alignItems: "center" }}
      >
        <table className="td-table">
          <thead>
            <tr>
              {slide.columns.map((column, index) => (
                <th key={index} scope="col">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slide.rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {row.map((cell, cellIndex) => (
                  <td key={cellIndex}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
