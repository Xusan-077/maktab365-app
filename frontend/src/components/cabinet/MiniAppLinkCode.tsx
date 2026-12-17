"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { authClient } from "@/lib/auth/client";

/** Telegram Mini App'ni shu akkauntga ulash uchun bir martalik kod (Mini App'da «Akkauntim bor»). */
export function MiniAppLinkCode() {
  const t = useTranslations("miniApp.linkCode");
  const [issued, setIssued] = useState<{ code: string; expires_in: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const get = async () => {
    setBusy(true);
    setFailed(false);
    try {
      setIssued(await authClient.createTelegramLinkCode());
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="border-border bg-surface flex flex-col gap-2 rounded-lg border p-3">
      <h5 className="text-sm font-medium">{t("title")}</h5>
      <p className="text-muted text-sm">{t("text")}</p>
      {issued && (
        <div role="status">
          <p className="font-mono text-2xl tracking-widest" data-testid="link-code">
            {issued.code}
          </p>
          <p className="text-muted text-xs">
            {t("expires", { minutes: Math.round(issued.expires_in / 60) })}
          </p>
        </div>
      )}
      {failed && (
        <p role="alert" className="text-danger text-sm">
          {t("failed")}
        </p>
      )}
      <Button variant="secondary" size="sm" className="self-start" loading={busy} onClick={get}>
        {t("get")}
      </Button>
    </div>
  );
}
