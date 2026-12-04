import { useTranslations } from "next-intl";

/** "—— yoki ——" ajratgichi (`label` — boshqa matn, masalan "yoki QR kod orqali"). */
export function AuthDivider({ label }: { label?: string }) {
  const t = useTranslations("authForm");
  return (
    <div className="text-muted flex items-center gap-3 text-sm" aria-hidden>
      <span className="bg-border h-px flex-1" />
      {label ?? t("or")}
      <span className="bg-border h-px flex-1" />
    </div>
  );
}
