import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

export type CardVariant = "default" | "flat" | "soft" | "dashed" | "danger";
export type CardPadding = "sm" | "md" | "lg";

const variants: Record<CardVariant, string> = {
  default: "border-border bg-surface shadow-sm",
  flat: "border-border bg-surface",
  soft: "border-border bg-subtle",
  dashed: "border-border border-dashed bg-transparent",
  danger: "border-danger/40 bg-danger-soft",
};

const paddings: Record<CardPadding, string> = { sm: "p-3", md: "p-4", lg: "p-6" };

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  /** Berilmasa — `p-5`. */
  padding?: CardPadding;
  /** Hover/focus effekti — ichida havola yoki tugma bo'lgan kartalar uchun. */
  interactive?: boolean;
}

export function Card({
  variant = "default",
  padding,
  interactive = false,
  className,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        "rounded-xl border",
        padding ? paddings[padding] : "p-5",
        variants[variant],
        interactive &&
          "focus-within:ring-ring/50 transition-shadow focus-within:ring-2 hover:shadow-md",
        className,
      )}
      {...props}
    />
  );
}

export function CardTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn("text-foreground text-base font-semibold", className)} {...props} />;
}

export function CardDescription({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("text-muted mt-1 text-sm", className)} {...props} />;
}
