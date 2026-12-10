import type { ComponentProps } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "accent"
  | "danger"
  | "danger-ghost"
  | "link"
  | "stage";
export type ButtonSize = "sm" | "md" | "lg" | "icon" | "icon-sm" | "icon-lg";

const base =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition-[color,background-color,border-color,box-shadow,transform] duration-150 select-none motion-safe:active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-primary-600 text-white shadow-xs hover:bg-primary-700 active:bg-primary-800",
  secondary: "border border-border bg-surface text-foreground shadow-xs hover:bg-subtle",
  /** `secondary` dan farqi: foni va soyasi yo'q. */
  outline: "border border-border bg-transparent text-foreground hover:bg-subtle",
  ghost: "text-foreground hover:bg-subtle",
  accent: "bg-accent text-on-accent shadow-xs hover:bg-accent-200",
  danger:
    "bg-danger-strong text-white shadow-xs hover:bg-danger-strong-hover active:bg-danger-strong-hover",
  "danger-ghost": "text-danger hover:bg-danger-soft",
  link: "text-link underline-offset-4 hover:underline",
  /** Qorong'i ko'rgich sahnasi ustidagi yarim shaffof tugma. */
  stage: "bg-white/10 text-white hover:bg-white/20",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-9 px-3 text-sm sm:h-8",
  md: "h-11 px-4 text-sm sm:h-10",
  lg: "h-12 px-6 text-base",
  icon: "size-11 sm:size-10",
  "icon-sm": "size-9 sm:size-8",
  "icon-lg": "size-12",
};

/** Havola (`<Link>`) ni tugma ko'rinishida chizish uchun ham ishlatiladi. */
export function buttonVariants({
  variant = "primary",
  size = "md",
  className,
}: { variant?: ButtonVariant; size?: ButtonSize; className?: string } = {}) {
  return cn(base, variants[variant], sizes[size], className);
}

export interface ButtonProps extends ComponentProps<"button"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

export function Button({
  variant,
  size,
  loading = false,
  disabled,
  className,
  children,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonVariants({ variant, size, className })}
      {...props}
    >
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
