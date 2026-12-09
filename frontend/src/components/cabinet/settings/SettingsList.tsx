"use client";

import type { ReactNode } from "react";
import { Check, ChevronRight, type LucideIcon } from "lucide-react";
import { Dialog } from "@/components/ui/Dialog";
import { cn } from "@/lib/utils/cn";

/** Ikonka katagi foni (token ranglar), qator mazmuniga qarab. */
export type RowTone = "blue" | "green" | "purple" | "red" | "amber" | "gray" | "teal";

const TONES: Record<RowTone, string> = {
  blue: "bg-team-blue",
  green: "bg-team-green-deep",
  purple: "bg-game-wheel",
  red: "bg-team-red-deep",
  amber: "bg-game-gold-ink",
  gray: "bg-muted",
  teal: "bg-game-rope",
};

/** Yumaloq burchakli guruh: qatorlar orasida ichkariga surilgan ingichka chiziq. */
export function SettingsGroup({
  children,
  label,
  className,
  testId,
}: {
  children: ReactNode;
  /** Guruh ustidagi kichik sarlavha (ekran o'qigichlar uchun ham). */
  label?: string;
  className?: string;
  testId?: string;
}) {
  return (
    <section className="flex flex-col gap-2">
      {label && (
        <h2 className="text-muted px-4 text-xs font-semibold tracking-wide uppercase">{label}</h2>
      )}
      <ul
        data-testid={testId}
        className={cn(
          "border-border bg-surface overflow-hidden rounded-2xl border shadow-xs",
          className,
        )}
      >
        {children}
      </ul>
    </section>
  );
}

export interface SettingsRowProps {
  label: string;
  /** O'ngdagi joriy qiymat (masalan, tanlangan til). */
  value?: ReactNode;
  icon?: LucideIcon;
  tone?: RowTone;
  onClick: () => void;
  /** Tanlov ro'yxatida joriy variant (belgi chiqadi, chevron yo'q). */
  checked?: boolean;
  /** `true` — chevron o'rniga hech narsa (bevosita harakat). */
  noChevron?: boolean;
  destructive?: boolean;
  disabled?: boolean;
  testId?: string;
  /** Qator ostidagi qisqa izoh. */
  hint?: string;
}

/** Bitta qator: ikonka · nom · qiymat · chevron. Butun qator tugma (kamida 52px). */
export function SettingsRow({
  label,
  value,
  icon: Icon,
  tone = "blue",
  onClick,
  checked,
  noChevron,
  destructive,
  disabled,
  testId,
  hint,
}: SettingsRowProps) {
  const selectable = checked !== undefined;
  return (
    <li
      className={cn(
        "relative",
        "before:bg-border before:absolute before:top-0 before:right-0 before:h-px first:before:hidden",
        Icon ? "before:left-14" : "before:left-4",
      )}
    >
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        data-testid={testId}
        aria-pressed={selectable ? checked : undefined}
        className="hover:bg-subtle focus-visible:bg-subtle flex min-h-[3.25rem] w-full items-center gap-3 px-4 py-2 text-left transition-colors disabled:opacity-50"
      >
        {Icon && (
          <span
            aria-hidden
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-lg text-white",
              destructive ? "bg-team-red-deep" : TONES[tone],
            )}
          >
            <Icon className="size-[1.125rem]" />
          </span>
        )}
        <span className="flex min-w-0 flex-1 flex-col">
          <span
            className={cn(
              "text-[0.9375rem] font-medium",
              destructive ? "text-team-red-deep" : "text-foreground",
            )}
          >
            {label}
          </span>
          {hint && <span className="text-muted truncate text-sm">{hint}</span>}
        </span>
        {value !== undefined && value !== null && (
          <span className="text-muted max-w-[45%] truncate text-[0.9375rem]">{value}</span>
        )}
        {selectable ? (
          <Check className={cn("text-link size-5 shrink-0", !checked && "invisible")} aria-hidden />
        ) : (
          !noChevron && <ChevronRight className="text-muted size-5 shrink-0" aria-hidden />
        )}
      </button>
    </li>
  );
}

/** Bosilmaydigan qator: ikonka, sarlavha va qisqa tushuntirish (maslahatlar uchun). */
export function SettingsInfoRow({
  icon: Icon,
  tone = "blue",
  title,
  text,
}: {
  icon: LucideIcon;
  tone?: RowTone;
  title: string;
  text: string;
}) {
  return (
    <li className="before:bg-border relative flex items-start gap-3 px-4 py-3 before:absolute before:top-0 before:right-0 before:left-14 before:h-px first:before:hidden">
      <span
        aria-hidden
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-lg text-white",
          TONES[tone],
        )}
      >
        <Icon className="size-[1.125rem]" />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[0.9375rem] font-medium">{title}</span>
        <span className="text-muted text-sm leading-relaxed text-pretty">{text}</span>
      </span>
    </li>
  );
}

/**
 * Sozlama oynasi: kompyuterda markazda, telefonda pastdan chiqadigan sheet. Mazmun faqat ochiq
 * paytida chiziladi — yopilib-ochilganda forma yangi holatdan boshlanadi.
 */
export function SettingsDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      className="max-sm:mx-0 max-sm:mt-auto max-sm:mb-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none"
    >
      {open && children}
    </Dialog>
  );
}
