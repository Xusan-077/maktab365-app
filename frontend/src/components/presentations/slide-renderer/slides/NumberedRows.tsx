"use client";

import { FitText } from "../FitText";
import { Badge, Card, SIZE, useFonts, useKind } from "../parts";

/**
 * Raqamli (yoki belgili) qatorlar (`plan`, `summary`, `points`): har band chapda accent chiziqli kartada, raqam doirasi va
 * matn; qatorlar bir xil bo'yda (`maxRow` dan oshmaydi), shrift hammasida bir xil. `columns` — 2 bo'lsa
 * raqamlash ustundan ustunga davom etadi.
 */
export function NumberedRows({
  items,
  maxRow,
  columns = 1,
  marker = "number",
}: {
  items: string[];
  maxRow: number;
  columns?: 1 | 2;
  /** `dot` — raqam o'rnida kichik accent doira (`points`). */
  marker?: "number" | "dot";
}) {
  const fonts = useFonts();
  const { colors } = useKind();
  const rows = Math.ceil(items.length / columns);
  return (
    <ol
      className="grid size-full min-h-0 grid-flow-col content-center"
      style={{
        gridTemplateRows: `repeat(${rows}, minmax(0, ${maxRow}px))`,
        gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
        gap: `${SIZE.gap * 0.8}px ${SIZE.gap * 1.6}px`,
      }}
    >
      {items.map((item, index) => (
        <li key={index} className="flex min-h-0">
          <Card
            edge="left"
            className="flex-1 items-center gap-[26px] py-[12px] pr-[30px] pl-[34px]"
          >
            {marker === "number" ? (
              <Badge label={String(index + 1)} size={Math.min(SIZE.badge, maxRow - 24)} />
            ) : (
              <span
                aria-hidden="true"
                className="size-[22px] shrink-0 rounded-full"
                style={{ background: colors.accent }}
              />
            )}
            <FitText
              text={item}
              max={SIZE.body}
              anchor="middle"
              className="h-full flex-1"
              font={fonts.body}
              group="rows"
            />
          </Card>
        </li>
      ))}
    </ol>
  );
}
