"use client";

import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils/cn";

/* Admin dashboard'larining umumiy bloklari (O'yinlar, Taqdimotlar → Analitika). */

export function Panel({
  id,
  title,
  subtitle,
  action,
  className,
  children,
}: {
  id: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className={cn(
        "border-border bg-surface flex min-w-0 flex-col gap-4 rounded-xl border p-4 sm:p-5",
        className,
      )}
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 id={id} className="text-lg font-semibold">
            {title}
          </h2>
          {subtitle && <p className="text-muted text-sm">{subtitle}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

export function Kpi({
  icon: Icon,
  label,
  value,
  hint,
  tone = "neutral",
  color,
  testId,
}: {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  hint: ReactNode;
  tone?: "neutral" | "danger" | "success";
  /** Ikonka kvadratining rangi (seriya identifikatsiyasi, masalan `var(--chart-1)`). */
  color?: string;
  testId: string;
}) {
  const background =
    tone === "danger"
      ? "var(--color-danger)"
      : tone === "success"
        ? "var(--color-success)"
        : (color ?? "var(--color-primary-600)");
  return (
    <div
      className="border-border bg-surface flex flex-col gap-3 rounded-xl border p-4 transition-shadow hover:shadow-md"
      data-testid={testId}
    >
      <dt className="text-muted flex items-center gap-2.5 text-sm">
        <span
          aria-hidden
          className="flex size-9 shrink-0 items-center justify-center rounded-lg text-white"
          style={{ background }}
        >
          <Icon className="size-5" />
        </span>
        {label}
      </dt>
      <dd className="flex flex-col gap-0.5">
        <span
          className={cn(
            "font-bold tabular-nums",
            typeof value === "number" ? "text-3xl" : "text-2xl whitespace-nowrap",
          )}
        >
          {value}
        </span>
        <span
          className={cn(
            "text-sm",
            tone === "danger" ? "text-danger" : tone === "success" ? "text-success" : "text-muted",
          )}
        >
          {hint}
        </span>
      </dd>
    </div>
  );
}

export function SimpleTable({ head, rows }: { head: [string, string]; rows: [string, number][] }) {
  return (
    <table className="w-full text-left text-sm">
      <thead className="text-muted border-border border-b">
        <tr>
          <th className="py-1 pr-4 font-medium">{head[0]}</th>
          <th className="py-1 text-right font-medium">{head[1]}</th>
        </tr>
      </thead>
      <tbody className="divide-border divide-y">
        {rows.map(([label, value]) => (
          <tr key={label}>
            <td className="py-1 pr-4">{label}</td>
            <td className="py-1 text-right tabular-nums">{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Uzun ro'yxatni yig'ish/yoyish: `hidden` — yashirin qatorlar soni (0 bo'lsa tugma yo'q). */
export function MoreButton({
  hidden,
  expanded,
  onToggle,
}: {
  hidden: number;
  expanded: boolean;
  onToggle: () => void;
}) {
  const t = useTranslations("admin.common");
  if (hidden <= 0) return null;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={expanded}
      className="text-link hover:bg-subtle focus-visible:ring-ring inline-flex min-h-9 w-fit items-center gap-1 rounded-lg px-2 text-sm font-medium focus-visible:ring-4 focus-visible:outline-none"
    >
      <ChevronDown
        aria-hidden
        className={cn("size-4 transition-transform", expanded && "rotate-180")}
      />
      {expanded ? t("showLess") : t("showMore", { count: hidden })}
    </button>
  );
}
