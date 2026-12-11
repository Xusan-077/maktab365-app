import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

export type CardVariant = "default" | "flat" | "elevated" | "soft" | "dashed" | "danger";
export type CardPadding = "sm" | "md" | "lg";

const variants: Record<CardVariant, string> = {
  default: "border-border bg-surface",
  flat: "border-border bg-surface",
  /** Ajratilgan karta: yagona yumshoq katta soya. */
  elevated: "border-border bg-surface shadow-[0_24px_64px_-24px_rgb(0_0_0/0.18)]",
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
        "rounded-2xl border",
        padding ? paddings[padding] : "p-5",
        variants[variant],
        interactive &&
          "focus-within:ring-ring/50 hover:bg-subtle transition-colors focus-within:ring-2",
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
