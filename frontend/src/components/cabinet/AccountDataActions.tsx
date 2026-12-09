"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { signOut } from "next-auth/react";
import { Download, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/hooks/useToast";
import { getApi } from "@/lib/api";
import { downloadJson } from "@/lib/utils/download";
import { SettingsDialog, SettingsRow } from "./settings/SettingsList";

/** Sozlamalar → Akkaunt qatorlari: ma'lumotni yuklab olish va akkauntni o'chirish (ikkalasi ham modal bilan). */
export function AccountDataActions() {
  const t = useTranslations("settings.data");
  const locale = useLocale();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<"export" | "delete" | null>(null);

  const exportData = useMutation({
    mutationFn: () => getApi().exportData(),
    onSuccess: (data) => {
      downloadJson("darslik365-data.json", data);
      setDialog(null);
    },
    onError: () => toast({ variant: "error", title: t("exportFailed") }),
  });

  const deleteAccount = useMutation({
    mutationFn: () => getApi().deleteAccount(),
    onSuccess: async () => {
      queryClient.clear();
      await signOut({ redirectTo: `/${locale}` });
    },
    onError: () => {
      setDialog(null);
      toast({ variant: "error", title: t("deleteFailed") });
    },
  });

  const busy = exportData.isPending || deleteAccount.isPending;
  const close = (open: boolean) => !open && !busy && setDialog(null);

  return (
    <>
      <SettingsRow
        icon={Download}
        tone="teal"
        label={t("export")}
        onClick={() => setDialog("export")}
      />
      <SettingsRow
        icon={Trash2}
        destructive
        label={t("delete")}
        onClick={() => setDialog("delete")}
        testId="settings-delete-account"
      />

      <SettingsDialog
        open={dialog === "export"}
        onOpenChange={close}
        title={t("export")}
        description={t("exportHint")}
      >
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" disabled={busy} onClick={() => setDialog(null)}>
            {t("cancel")}
          </Button>
          <Button loading={exportData.isPending} onClick={() => exportData.mutate()}>
            <Download className="size-4" aria-hidden />
            {t("exportConfirm")}
          </Button>
        </div>
      </SettingsDialog>

      <SettingsDialog
        open={dialog === "delete"}
        onOpenChange={close}
        title={t("confirmTitle")}
        description={t("confirmText")}
      >
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" disabled={busy} onClick={() => setDialog(null)}>
            {t("cancel")}
          </Button>
          <Button
            variant="danger"
            loading={deleteAccount.isPending}
            onClick={() => deleteAccount.mutate()}
          >
            {t("confirmDelete")}
          </Button>
        </div>
      </SettingsDialog>
    </>
  );
}
