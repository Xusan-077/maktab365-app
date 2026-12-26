"use client";

import { useTranslations } from "next-intl";
import { Chip } from "@/components/ui/Chip";

const PERIODS = [7, 30, 90] as const;

/** Analitika sahifalarining davr tanlovi: hammasida bir xil ko'rinish va yozuv. */
export function PeriodPicker({
  value,
  onChange,
}: {
  value: (typeof PERIODS)[number];
  onChange: (days: (typeof PERIODS)[number]) => void;
}) {
  const t = useTranslations("admin.common");
  return (
    <div role="group" aria-label={t("period")} className="flex gap-2">
      {PERIODS.map((days) => (
        <Chip
          key={days}
          selected={value === days}
          onClick={() => onChange(days)}
          className="whitespace-nowrap"
        >
          {t("lastDays", { days })}
        </Chip>
      ))}
    </div>
  );
}
