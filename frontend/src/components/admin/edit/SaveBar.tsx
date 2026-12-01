import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";

export interface SaveBarProps {
  /** O'zgargan maydon guruhlari soni; 0 — panel ko'rinmaydi. */
  count: number;
  saving: boolean;
  onSave: () => void;
  onReset: () => void;
  /** Saqlash xatosi (umumiy; maydon xatolari formada). */
  error?: string;
}

/** Tahrir sahifasining pastki yopishqoq paneli: «N ta o'zgarish saqlanmagan · Bekor qilish · Saqlash». */
export function SaveBar({ count, saving, onSave, onReset, error }: SaveBarProps) {
  const t = useTranslations("admin.edit");

  useEffect(() => {
    if (count === 0) return;
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "s") return;
      event.preventDefault();
      if (!saving) onSave();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [count, saving, onSave]);

  if (count === 0) return null;

  return (
    <div
      role="region"
      aria-label={t("barLabel")}
      data-testid="save-bar"
      className="border-border bg-surface sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 flex flex-col gap-2 rounded-xl border p-3 shadow-lg sm:flex-row sm:items-center sm:justify-between lg:bottom-4"
    >
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-sm font-medium" aria-live="polite">
          {t("unsaved", { count })}
        </p>
        {error && (
          <p role="alert" className="text-danger text-sm">
            {error}
          </p>
        )}
      </div>
      <div className="flex shrink-0 gap-2">
        <Button variant="ghost" onClick={onReset} disabled={saving}>
          {t("reset")}
        </Button>
        <Button onClick={onSave} loading={saving}>
          {t("save")}
        </Button>
      </div>
    </div>
  );
}
