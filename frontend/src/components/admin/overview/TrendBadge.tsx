"use client";

import { ArrowDownRight, ArrowUpRight, Minus, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { trend } from "@/lib/admin/overview";
import { cn } from "@/lib/utils/cn";

/** Oldingi teng davrga nisbatan o'zgarish belgisi. */
export function TrendBadge({ current, previous }: { current: number; previous: number }) {
  const t = useTranslations("admin.overview.trend");
  const value = trend(current, previous);
  const Icon: LucideIcon =
    value.kind === "up" || value.kind === "new"
      ? ArrowUpRight
      : value.kind === "down"
        ? ArrowDownRight
        : Minus;
  const text =
    value.kind === "up" || value.kind === "down"
      ? t(value.kind, { percent: value.percent })
      : t(value.kind);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-xs font-medium",
        value.kind === "up" || value.kind === "new"
          ? "bg-success-soft text-success-soft-foreground"
          : value.kind === "down"
            ? "bg-danger-soft text-danger-soft-foreground"
            : "bg-subtle text-muted",
      )}
      title={t("vsPrevious")}
    >
      <Icon aria-hidden className="size-3.5" />
      {text}
    </span>
  );
}
