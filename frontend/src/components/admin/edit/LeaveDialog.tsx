import { useTranslations } from "next-intl";
import { ConfirmDialog } from "../ConfirmDialog";

/** «Saqlanmagan o'zgarishlar bor» — `useUnsavedChangesGuard` ning `pendingHref` i bilan. */
export function LeaveDialog({
  open,
  onStay,
  onLeave,
}: {
  open: boolean;
  onStay: () => void;
  onLeave: () => void;
}) {
  const t = useTranslations("admin.edit");
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onStay();
      }}
      title={t("leaveTitle")}
      description={t("leaveText")}
      confirmLabel={t("leaveConfirm")}
      onConfirm={onLeave}
    />
  );
}
