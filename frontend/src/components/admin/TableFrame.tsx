import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

/** Jadval sarlavhasi qatori: barcha admin jadvallarida bir xil. */
export const TABLE_HEAD = "bg-subtle text-muted text-left";

/**
 * Admin jadvalining o'rami: tor ekranda jadval shu yerda suriladi, sahifa emas.
 * `relative` — jadval ichidagi `sr-only` (absolute) matn o'ramdan chiqib sahifani kengaytirmasin.
 */
export function TableFrame({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "border-border bg-surface relative overflow-x-auto rounded-xl border",
        className,
      )}
      {...props}
    />
  );
}
