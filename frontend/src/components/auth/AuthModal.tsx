"use client";

import { useCallback, useEffect, useState } from "react";

import { usePathname, useSearchParams } from "next/navigation";
import { getSession, signIn } from "next-auth/react";
import { useLocale, useTranslations } from "next-intl";
import { Dialog } from "@/components/ui/Dialog";
import { useAuthErrorText } from "@/hooks/useAuthErrorText";
import { useCompleteSignIn } from "@/hooks/useCompleteSignIn";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { markGoogleLogin } from "@/lib/analytics/login";
import { GOOGLE_PROVIDER } from "@/lib/auth/config";
import { readLoginModalRequest, withoutLoginModalParams } from "@/lib/auth/login-modal";
import { ROUTES } from "@/lib/utils/routes";
import { useAuthModalStore } from "@/stores/auth-modal.store";
import { FormAlert } from "./FormAlert";
import { GoogleIcon } from "./GoogleIcon";
import { TelegramLoginPanel } from "./TelegramLoginPanel";
import { Spinner } from "@/components/ui/Spinner";

const googleButton =
  "border-input-border bg-field text-foreground hover:bg-subtle inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg border px-4 text-sm font-medium transition-colors disabled:opacity-70";

/**
 * Yagona "Kirish" oynasi (o'quvchi va ustoz uchun; alohida kirish sahifasi yo'q — `/login` faqat
 * admin uchun). Tartib: tepada bir qatorda Google va Telegram tugmalari, pastda «yoki QR kod orqali»
 * va QR (boshqa qurilmadagi Telegram). Google — OAuth yo'naltirish, qaytgach `/onboarding` (profili
 * bor bo'lsa proxy panelga o'tkazadi). Mobilda pastki sheet, desktopda markazda 420px karta. Yopilganda
 * ichki holat (va polling) butunlay tashlanadi. Kirgach: kutilgan amal (`onSuccess`, profil tayyor
 * bo'lsa) bajariladi va rol paneliga o'tiladi (`useCompleteSignIn`).
 */
export function AuthModal() {
  const t = useTranslations("authModal");
  const tf = useTranslations("authForm");
  const errorText = useAuthErrorText();
  const [googlePending, setGooglePending] = useState(false);
  const open = useAuthModalStore((state) => state.open);
  const reason = useAuthModalStore((state) => state.reason);
  const error = useAuthModalStore((state) => state.error);
  const close = useAuthModalStore((state) => state.close);
  const mobile = useMediaQuery("(max-width: 767px)");
  const locale = useLocale();
  const complete = useCompleteSignIn();

  const onSignedIn = useCallback(async () => {
    const { onSuccess, returnTo } = useAuthModalStore.getState();
    close();
    if ((await getSession())?.user?.onboarded !== false) onSuccess?.();
    await complete(returnTo);
  }, [close, complete]);

  const google = () => {
    setGooglePending(true);
    markGoogleLogin();
    void signIn(GOOGLE_PROVIDER, { redirectTo: `/${locale}${ROUTES.onboarding}` });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !next && close()}
      title={t("title")}
      description={t(`reason.${reason}`)}
      placement={mobile ? "bottom" : "center"}
      className={mobile ? "pb-[env(safe-area-inset-bottom)]" : "max-w-[420px]"}
    >
      {open && (
        <div
          className="flex animate-[ui-rise_240ms_cubic-bezier(0.22,1,0.36,1)] flex-col gap-5"
          data-testid="auth-modal"
        >
          {error && <FormAlert>{errorText(error)}</FormAlert>}
          <TelegramLoginPanel
            onSignedIn={onSignedIn}
            leading={
              <button
                type="button"
                onClick={google}
                disabled={googlePending}
                aria-busy={googlePending || undefined}
                aria-label={tf("google")}
                className={googleButton}
                data-testid="google-login"
              >
                {googlePending ? <Spinner className="size-5" /> : <GoogleIcon className="size-5" />}
                <span aria-hidden>{t("google")}</span>
              </button>
            }
          />
          <p className="text-muted text-center text-xs">{t("guestNote")}</p>
        </div>
      )}
    </Dialog>
  );
}

/**
 * `?kirish=1[&callbackUrl=…][&authError=…]` (proxy, sessiya tugashi, Google xatosi) — kirish oynasini
 * ochadi va parametrlarni URL'dan olib tashlaydi. `callbackUrl` o'z paneli ichida bo'lsa, o'sha ochiladi.
 * `useSearchParams` sababli `<Suspense>` ichida ishlatiladi.
 */
export function AuthModalUrlOpener() {
  const params = useSearchParams();
  const pathname = usePathname();

  useEffect(() => {
    const request = readLoginModalRequest(new URLSearchParams(params.toString()));
    if (!request) return;
    const { callbackUrl, authError } = request;
    window.history.replaceState(
      window.history.state,
      "",
      `${pathname}${withoutLoginModalParams(new URLSearchParams(params.toString()))}`,
    );
    useAuthModalStore.getState().openModal({
      error: authError,
      returnTo: callbackUrl,
    });
  }, [params, pathname]);

  return null;
}
