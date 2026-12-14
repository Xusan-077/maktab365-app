"use client";

import { useState } from "react";
import { KeyRound, Send } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { getSession, signIn } from "next-auth/react";
import { useLocale, useTranslations } from "next-intl";
import { FormAlert } from "@/components/auth/FormAlert";
import { TelegramLoginPanel } from "@/components/auth/TelegramLoginPanel";
import { MAIN_CONTENT_ID } from "@/components/layout/SkipLink";
import AuthSectionThree from "@/components/ui/auth-section-3";
import { useAuthErrorText } from "@/hooks/useAuthErrorText";
import { useSignOut } from "@/hooks/useSignOut";
import { PASSWORD_PROVIDER } from "@/lib/auth/config";
import { broadcastSessionEvent } from "@/lib/auth/session-sync";
import { Link } from "@/lib/i18n/navigation";
import { ROUTES, safeCallbackPath } from "@/lib/utils/routes";
import type { LoginValues } from "@/lib/validation/auth";
import { LoginMethodSwitch } from "./LoginMethodSwitch";
import { PreferencesBar } from "./PreferencesBar";

/** Kirgach: `callbackUrl` admin hududida bo'lsa — o'sha, aks holda `/admin`. */
function adminTarget(locale: string, callbackUrl: string | null): string {
  const admin = `/${locale}${ROUTES.admin}`;
  const callback = safeCallbackPath(callbackUrl);
  return callback && (callback === admin || callback.startsWith(`${admin}/`)) ? callback : admin;
}

type Method = "password" | "telegram";

const PASSWORD_PANEL = "login-panel-password";
const TELEGRAM_PANEL = "login-panel-telegram";

/**
 * Boshqaruv paneliga kirish (`/login`, prod'da `admin.darslik365.uz`). Ko'rinish —
 * `ui/auth-section-3`; bu yerda faqat mantiq: email+parol yoki Telegram (bot havolasi / QR).
 * O'quvchi/teacher bu yerda kirmaydi (ular — `AuthModal`): staff bo'lmagan hisob bilan kirilsa sessiya
 * darhol yopiladi (`not_staff`).
 */
export function AdminLoginView() {
  const t = useTranslations("login");
  const tf = useTranslations("authForm");
  const locale = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const errorText = useAuthErrorText();
  const signOut = useSignOut();
  const [method, setMethod] = useState<Method>("password");
  const [telegramError, setTelegramError] = useState<string>();
  const [done, setDone] = useState(false);

  /** Sessiya tayyor: staff bo'lsa panel ochiladi, aks holda sessiya yopiladi va xato tashlanadi. */
  const enterPanel = async () => {
    const user = (await getSession())?.user;
    if (!user?.staff) {
      await signOut({ redirect: false });
      throw new Error(errorText("not_staff"));
    }
    setDone(true);
    broadcastSessionEvent("signed-in");
    router.replace(adminTarget(locale, searchParams.get("callbackUrl")));
    router.refresh();
  };

  const submit = async ({ email, password }: LoginValues) => {
    const result = await signIn(PASSWORD_PROVIDER, {
      redirect: false,
      mode: "login",
      email,
      password,
    }).catch(() => ({ error: "network", code: "network_error" }));
    if (result?.error) throw new Error(errorText(result.code ?? "unknown"));
    await enterPanel();
  };

  const chooseMethod = (next: Method) => {
    setMethod(next);
    setTelegramError(undefined);
  };

  return (
    <AuthSectionThree
      mainId={MAIN_CONTENT_ID}
      onSubmit={submit}
      done={done}
      toolbar={<PreferencesBar />}
      header={
        <LoginMethodSwitch
          label={t("methodsLabel")}
          value={method}
          onChange={chooseMethod}
          options={[
            {
              id: "password",
              label: t("methodPassword"),
              icon: <KeyRound className="size-4" aria-hidden />,
              panelId: PASSWORD_PANEL,
            },
            {
              id: "telegram",
              label: t("methodTelegram"),
              icon: <Send className="size-4" aria-hidden />,
              panelId: TELEGRAM_PANEL,
            },
          ]}
        />
      }
      showAlternative={method === "telegram"}
      alternative={
        <div
          id={TELEGRAM_PANEL}
          role="tabpanel"
          aria-labelledby={`${TELEGRAM_PANEL}-tab`}
          className="flex flex-col gap-3"
        >
          {telegramError && <FormAlert>{telegramError}</FormAlert>}
          <p className="text-muted text-center text-sm">{t("telegramHint")}</p>
          {!done && (
            <TelegramLoginPanel
              staffOnly
              onSignedIn={() =>
                enterPanel().catch((error: Error) => setTelegramError(error.message))
              }
            />
          )}
        </div>
      }
      footer={
        <>
          {method === "password" && (
            <Link
              href={ROUTES.forgotPassword}
              className="text-link inline-flex min-h-11 items-center text-sm font-medium hover:underline"
            >
              {tf("forgotLink")}
            </Link>
          )}
          <Link
            href={ROUTES.home}
            className="text-muted hover:text-foreground inline-flex min-h-11 items-center gap-1.5 text-sm font-medium transition-colors"
          >
            {t("backToSite")}
          </Link>
        </>
      }
    />
  );
}
