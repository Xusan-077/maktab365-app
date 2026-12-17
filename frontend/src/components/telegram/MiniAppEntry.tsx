"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getSession, signIn } from "next-auth/react";
import { useLocale, useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useCompleteSignIn } from "@/hooks/useCompleteSignIn";
import { TELEGRAM_WEBAPP_PROVIDER } from "@/lib/auth/config";
import {
  adminMiniAppUrl,
  markMiniApp,
  TELEGRAM_SCRIPT_SRC,
  type MiniAppPanel,
} from "@/lib/telegram/mini-app";
import { loadWebApp, type TelegramWebApp } from "@/lib/telegram/webapp";
import { ROUTES } from "@/lib/utils/routes";
import { MiniAppLink, type LinkInput } from "./MiniAppLink";

type Phase = "booting" | "working" | "needs_link" | "outside" | "error";
type Action = "login" | "signup" | "link";

interface Props {
  panel: MiniAppPanel;
  /** `ADMIN_URL` (ommaviy manzil): xodim shu domenda qayta kiradi. */
  adminUrl?: string;
}

/**
 * `/tg`: `initData` backend'ga yuboriladi (imzo, muddat, rol — serverda), keyin rolga mos panelga
 * o'tiladi. Telegram ulanmagan bo'lsa — ulash yoki yangi akkaunt; keyingi safar so'ralmaydi.
 */
export function MiniAppEntry({ panel, adminUrl }: Props) {
  const t = useTranslations("miniApp");
  const locale = useLocale();
  const complete = useCompleteSignIn();
  const app = useRef<TelegramWebApp | null>(null);
  const [phase, setPhase] = useState<Phase>("booting");
  // Ulash ekrani bir marta ochilgach qayta o'rnatilmaydi (kiritilgan kod/rejim yo'qolmasin).
  const [needsLink, setNeedsLink] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handOffToAdmin = useCallback(() => {
    const webApp = app.current;
    if (!webApp || !adminUrl || window.location.origin === new URL(adminUrl).origin) return false;
    window.location.assign(
      adminMiniAppUrl(adminUrl, locale, {
        initData: webApp.initData,
        platform: webApp.platform,
        version: webApp.version,
        themeParams: webApp.themeParams,
      }),
    );
    return true;
  }, [adminUrl, locale]);

  const run = useCallback(
    async (action: Action, extra: Record<string, string> = {}) => {
      const webApp = app.current;
      if (!webApp) return;
      setPhase("working");
      setError(null);
      const result = await signIn(TELEGRAM_WEBAPP_PROVIDER, {
        redirect: false,
        initData: webApp.initData,
        action,
        panel,
        locale,
        ...extra,
      }).catch(() => ({ error: "network", code: "network_error" }));
      const code = result?.error ? (result.code ?? "unknown") : null;
      if (code === "telegram_needs_link") {
        setNeedsLink(true);
        return setPhase("needs_link");
      }
      if (code === "staff_use_admin_panel" && handOffToAdmin()) return;
      if (code) {
        setError(code);
        return setPhase(action === "login" ? "error" : "needs_link");
      }
      const staff = (await getSession())?.user?.staff;
      await complete(staff ? `/${locale}${ROUTES.admin}` : null);
    },
    [complete, handOffToAdmin, locale, panel],
  );

  useEffect(() => {
    let active = true;
    void loadWebApp(TELEGRAM_SCRIPT_SRC).then((webApp) => {
      if (!active) return;
      if (!webApp?.initData) return setPhase("outside");
      app.current = webApp;
      try {
        markMiniApp(window.sessionStorage);
      } catch {
        // sessionStorage yopiq: keyingi sahifalarda hash'siz aniqlanmaydi, xolos.
      }
      void run("login");
    });
    return () => {
      active = false;
    };
    // Bir marta: `run` har renderda o'zgarmaydi, lekin qayta kirish tugma orqali.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (phase === "outside") {
    return <Notice title={t("outside.title")} text={t("outside.text")} />;
  }
  if (phase === "error") {
    return (
      <Notice
        title={t(`errors.${error && t.has(`errors.${error}`) ? error : "unknown"}`)}
        action={
          <Button size="lg" className="w-full" onClick={() => void run("login")}>
            {t("retry")}
          </Button>
        }
      />
    );
  }
  if (needsLink) {
    return (
      <MiniAppLink
        busy={phase === "working"}
        error={error}
        onCreate={() => void run("signup")}
        onLink={(input: LinkInput) => void run("link", input)}
      />
    );
  }
  return (
    <div
      role="status"
      className="text-muted flex flex-col items-center gap-3 py-16"
      data-testid="mini-app-loading"
    >
      <Loader2 className="size-6 animate-spin" aria-hidden />
      <p className="text-sm">{t("loading")}</p>
    </div>
  );
}

function Notice({
  title,
  text,
  action,
}: {
  title: string;
  text?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="space-y-4 py-12 text-center" role="alert">
      <h1 className="text-lg font-semibold">{title}</h1>
      {text && <p className="text-muted text-sm">{text}</p>}
      {action}
    </div>
  );
}
