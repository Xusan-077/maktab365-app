"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { getSession, signIn } from "next-auth/react";
import { useLocale, useTranslations } from "next-intl";
import { Dialog } from "@/components/ui/Dialog";
import { EASE_OUT, m } from "@/components/ui/motion";
import { useAuthErrorText } from "@/hooks/useAuthErrorText";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { GOOGLE_PROVIDER } from "@/lib/auth/config";
import { readLoginModalRequest, withoutLoginModalParams } from "@/lib/auth/login-modal";
import { saveReturnTo } from "@/lib/auth/return-to";
import { ROUTES } from "@/lib/utils/routes";
import { useAuthModalStore } from "@/stores/auth-modal.store";
import { FormAlert } from "./FormAlert";
import { GoogleIcon } from "./GoogleIcon";
import { TelegramLoginPanel } from "./TelegramLoginPanel";

const googleButton =
  "border-border bg-surface text-foreground hover:bg-subtle inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border px-4 text-[15px] font-semibold transition-[background-color,transform] motion-safe:active:scale-[0.98] disabled:opacity-70";

/**
 * Yagona "Kirish" oynasi (o'quvchi va ustoz uchun; alohida kirish sahifasi yo'q — `/kirish` faqat
 * admin uchun). Tartib: tepada bir qatorda Google va Telegram tugmalari, pastda «yoki QR kod orqali»
 * va QR (boshqa qurilmadagi Telegram). Google — OAuth yo'naltirish, qaytgach `/onboarding` (profili
 * bor bo'lsa proxy panelga o'tkazadi). Mobilda pastki sheet, desktopda markazda 420px karta. Yopilganda
 * ichki holat (va polling) butunlay tashlanadi. Kirgach: onboarding tugamagan bo'lsa `/onboarding`,
 * aks holda kutilgan amal (`onSuccess`) bajariladi.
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
  const router = useRouter();
  const locale = useLocale();

  const onSignedIn = useCallback(async () => {
    const { onSuccess, returnTo } = useAuthModalStore.getState();
    close();
    const user = (await getSession())?.user;
    if (user?.onboarded === false) {
      if (returnTo) saveReturnTo(returnTo);
      router.push(`/${locale}${ROUTES.onboarding}`);
      return;
    }
    onSuccess?.();
    router.refresh();
  }, [close, router, locale]);

  const google = () => {
    setGooglePending(true);
    // OAuth sahifadan chiqarib yuboradi: kirgach qaytish uchun joyni eslab qolamiz.
    const { returnTo } = useAuthModalStore.getState();
    saveReturnTo(returnTo ?? `${window.location.pathname}${window.location.search}`);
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
        <m.div
          initial={{ opacity: 0, y: mobile ? 24 : 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: EASE_OUT }}
          className="flex flex-col gap-5"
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
                {googlePending ? (
                  <Loader2 className="size-5 animate-spin" aria-hidden />
                ) : (
                  <GoogleIcon className="size-5" />
                )}
                <span aria-hidden>{t("google")}</span>
              </button>
            }
          />
          <p className="text-muted text-center text-xs">{t("guestNote")}</p>
        </m.div>
      )}
    </Dialog>
  );
}

/**
 * `?kirish=1[&callbackUrl=…][&authError=…]` (proxy, sessiya tugashi, Google xatosi) — kirish oynasini
 * ochadi va parametrlarni URL'dan olib tashlaydi. Kirgach `callbackUrl` ga o'tiladi.
 * `useSearchParams` sababli `<Suspense>` ichida ishlatiladi.
 */
export function AuthModalUrlOpener() {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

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
      onSuccess: callbackUrl ? () => router.push(callbackUrl) : undefined,
    });
  }, [params, pathname, router]);

  return null;
}
