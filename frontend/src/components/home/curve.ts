import type { CSSProperties } from "react";

/** `.fan` elementining markazdan uzoqligi (`--o`, `globals.css`). */
export const curveOffset = (index: number, count: number) =>
  ({ "--o": index - (count - 1) / 2 }) as CSSProperties;
