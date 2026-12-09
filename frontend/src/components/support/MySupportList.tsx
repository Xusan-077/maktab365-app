"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bug, CircleHelp, FileWarning, Lightbulb, type LucideIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  SettingsDialog,
  SettingsGroup,
  SettingsRow,
} from "@/components/cabinet/settings/SettingsList";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/hooks/useAuth";
import { apiQueries } from "@/lib/api/queries";
import type { Locale } from "@/lib/i18n/config";
import { formatDate } from "@/lib/utils/format-date";
import type { SupportKind, SupportStatus } from "@/types/support";

const STATUS_VARIANT: Record<SupportStatus, BadgeVariant> = {
  new: "neutral",
  in_progress: "primary",
  resolved: "success",
  spam: "neutral",
};

export const KIND_ICON: Record<SupportKind, LucideIcon> = {
  question: CircleHelp,
  suggestion: Lightbulb,
  bug: Bug,
  content_error: FileWarning,
};

/** "Mening xabarlarim": murojaatlar ro'yxati (qator bosilsa — to'liq matn va holat modalda). */
export function MySupportList() {
  const t = useTranslations("support");
  const locale = useLocale() as Locale;
  const { signedIn } = useAuth();
  const { data, isPending, isError } = useQuery({ ...apiQueries.mySupport(), enabled: signedIn });
  const [openId, setOpenId] = useState<string | null>(null);

  if (isError) return <p className="text-muted">{t("mine.loadFailed")}</p>;
  if (isPending) return <Skeleton className="h-24 w-full rounded-2xl" />;
  if (data.length === 0) {
    return (
      <p className="border-border text-muted rounded-2xl border border-dashed px-4 py-8 text-center">
        {t("mine.empty")}
      </p>
    );
  }

  const status = (value: SupportStatus) => t(`statuses.${value === "spam" ? "new" : value}`);
  const selected = data.find((item) => item.id === openId);

  return (
    <>
      <SettingsGroup testId="my-support">
        {data.map((item) => (
          <SettingsRow
            key={item.id}
            icon={KIND_ICON[item.kind]}
            tone="blue"
            label={t(`kinds.${item.kind}`)}
            hint={item.message}
            value={<Badge variant={STATUS_VARIANT[item.status]}>{status(item.status)}</Badge>}
            onClick={() => setOpenId(item.id)}
          />
        ))}
      </SettingsGroup>

      <SettingsDialog
        open={Boolean(selected)}
        onOpenChange={(open) => !open && setOpenId(null)}
        title={selected ? t(`kinds.${selected.kind}`) : ""}
        description={selected ? formatDate(selected.createdAt, locale, "dateTime") : undefined}
      >
        {selected && (
          <>
            <div>
              <Badge variant={STATUS_VARIANT[selected.status]}>{status(selected.status)}</Badge>
            </div>
            <p className="break-words whitespace-pre-line">{selected.message}</p>
          </>
        )}
      </SettingsDialog>
    </>
  );
}
