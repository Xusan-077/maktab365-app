"use client";

import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Select } from "@/components/ui/Select";
import { customizedTypes } from "@/lib/presentations/slide-renderer/layout";
import type { PptxTemplate } from "@/lib/template-decks/types";

/**
 * «Qaytadan to'ldirish»: manba shablon (asosiy yoki avval tanlangani) maketi shu shablonning
 * joriy maketi ustiga yoziladi — shuning uchun tasdiq so'raladi; saqlanmagan o'zgarishlar ham
 * ogohlantiriladi. Server ranglarni shu shablon fonining yorqinligiga moslaydi.
 */
export function RefillLayoutDialog({
  open,
  onOpenChange,
  sources,
  defaultSource,
  hasLayout,
  dirty,
  pending,
  error,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Maketi sozlangan boshqa dizayn shablonlari. */
  sources: PptxTemplate[];
  defaultSource: string;
  /** Shu shablonda saqlangan maket bor — ustiga yoziladi. */
  hasLayout: boolean;
  dirty: boolean;
  pending: boolean;
  error?: string;
  onConfirm: (source: string) => void;
}) {
  const t = useTranslations("slideRenderer.layout.refill");
  const [picked, setPicked] = useState<string | null>(null);
  const sourceId = picked ?? defaultSource;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setPicked(null);
        onOpenChange(next);
      }}
      title={t("title")}
      description={t("lead")}
      className="sm:max-w-lg"
    >
      <div className="flex flex-col gap-4" data-testid="refill-dialog">
        <Select
          label={t("source")}
          placeholder={t("sourcePlaceholder")}
          options={sources.map((item) => ({
            value: item.id,
            label: `${item.name}${item.is_base_layout ? ` — ${t("base")}` : ""} — ${t("count", { count: customizedTypes(item.slide_layouts).length })}`,
          }))}
          value={sourceId}
          onChange={setPicked}
          searchable={false}
          data-testid="refill-source"
        />
        {(hasLayout || dirty) && (
          <p
            role="alert"
            className="bg-accent-soft text-accent-soft-foreground flex gap-2 rounded-lg p-3 text-sm"
            data-testid="refill-warning"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {dirty ? t("overwriteDirty") : t("overwrite")}
          </p>
        )}
        {error && (
          <p role="alert" className="text-danger text-sm">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            {t("cancel")}
          </Button>
          <Button
            type="button"
            variant="danger"
            disabled={!sourceId}
            loading={pending}
            onClick={() => onConfirm(sourceId)}
            data-testid="refill-confirm"
          >
            {t("confirm")}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
