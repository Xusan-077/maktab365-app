"use client";

import { useState, type KeyboardEvent } from "react";
import { yupResolver } from "@hookform/resolvers/yup";
import { ArrowLeft, ArrowRight, CheckCircle2, KeyRound, ShieldCheck } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { getSession, signIn } from "next-auth/react";
import { useLocale, useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { AuthDivider } from "@/components/auth/AuthDivider";
import { FormAlert } from "@/components/auth/FormAlert";
import { TelegramLoginPanel } from "@/components/auth/TelegramLoginPanel";
import { Logo } from "@/components/layout/Logo";
import { MAIN_CONTENT_ID } from "@/components/layout/SkipLink";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { useAuthErrorText } from "@/hooks/useAuthErrorText";
import { useSignOut } from "@/hooks/useSignOut";
import { PASSWORD_PROVIDER } from "@/lib/auth/config";
import { broadcastSessionEvent } from "@/lib/auth/session-sync";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { ROUTES, safeCallbackPath } from "@/lib/utils/routes";
import { loginSchema, type LoginValues } from "@/lib/validation/auth";
import { PreferencesBar } from "./PreferencesBar";

/** Kirgach: `callbackUrl` admin hududida bo'lsa — o'sha, aks holda `/admin`. */
function adminTarget(locale: string, callbackUrl: string | null): string {
  const admin = `/${locale}${ROUTES.admin}`;
  const callback = safeCallbackPath(callbackUrl);
  return callback && (callback === admin || callback.startsWith(`${admin}/`)) ? callback : admin;
}

type Phase = "idle" | "submitting" | "success";

/**
 * Boshqaruv paneliga kirish (`/kirish`, prod'da `admin.darslik365.uz`): email va parol bitta formada.
 * Interaktiv: maydon tark etilgach jonli tekshiruv, Caps Lock ogohlantirishi, xatoda karta silkinadi
 * (motion-safe), muvaffaqiyatda tugma «Kirildi» holatiga o'tadi va panel ochiladi.
 * O'quvchi/ustoz bu yerda kirmaydi (ular — `AuthModal`): staff bo'lmagan hisob bilan kirilsa sessiya
 * darhol yopiladi. Amallar tartibi: «Kirish» → «Parolni unutdingizmi?» → pastda «Saytga qaytish».
 */
export function AdminLoginView() {
  const t = useTranslations("login");
  const tf = useTranslations("authForm");
  const locale = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const errorText = useAuthErrorText();
  const signOut = useSignOut();
  const [formError, setFormError] = useState<string>();
  const [phase, setPhase] = useState<Phase>("idle");
  const [shaking, setShaking] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: yupResolver(loginSchema),
    mode: "onTouched",
    defaultValues: { email: searchParams.get("email")?.trim() ?? "", password: "" },
  });

  const fail = (code: string) => {
    setFormError(code);
    setPhase("idle");
    setShaking(true);
  };

  /** Sessiya tayyor: staff bo'lsa panel ochiladi, aks holda sessiya yopiladi. */
  const enterPanel = async () => {
    const user = (await getSession())?.user;
    if (!user?.staff) {
      await signOut({ redirect: false });
      fail("not_staff");
      return;
    }
    setPhase("success");
    broadcastSessionEvent("signed-in");
    router.replace(adminTarget(locale, searchParams.get("callbackUrl")));
    router.refresh();
  };

  const onSubmit = handleSubmit(
    async ({ email, password }) => {
      setFormError(undefined);
      setPhase("submitting");
      const result = await signIn(PASSWORD_PROVIDER, {
        redirect: false,
        mode: "login",
        email,
        password,
      }).catch(() => ({ error: "network", code: "network_error" }));
      if (result?.error) {
        fail(result.code ?? "unknown");
        return;
      }
      await enterPanel();
    },
    () => setShaking(true),
  );

  const trackCapsLock = (event: KeyboardEvent<HTMLInputElement>) =>
    setCapsLock(event.getModifierState?.("CapsLock") ?? false);

  const passwordField = register("password");
  const busy = phase !== "idle";

  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden px-4 py-6 sm:px-6">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <span className="bg-primary-500/15 absolute -top-24 -left-24 size-80 rounded-full blur-3xl motion-safe:animate-[auth-float_14s_ease-in-out_infinite]" />
        <span className="bg-accent-300/25 absolute -right-20 -bottom-28 size-96 rounded-full blur-3xl motion-safe:animate-[auth-float_18s_ease-in-out_infinite_reverse]" />
      </div>

      <header className="enter mx-auto flex w-full max-w-[420px] items-center justify-between gap-4">
        <Logo height={28} />
        <PreferencesBar />
      </header>

      <main
        id={MAIN_CONTENT_ID}
        tabIndex={-1}
        className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-8 focus:outline-none"
      >
        <div
          onAnimationEnd={(event) => {
            if (event.animationName === "auth-shake") setShaking(false);
          }}
          className={cn(
            "enter bg-surface/95 flex flex-col gap-6 rounded-2xl border p-6 shadow-lg backdrop-blur transition-colors duration-300 sm:p-8",
            phase === "success" ? "border-success" : "border-border",
            shaking && "motion-safe:animate-[auth-shake_0.4s_ease-in-out]",
          )}
          style={{ ["--i" as string]: 1 }}
          data-testid="login-card"
          data-phase={phase}
        >
          <div className="flex flex-col gap-2">
            <span
              className={cn(
                "inline-flex size-11 items-center justify-center rounded-xl transition-colors duration-300",
                phase === "success"
                  ? "bg-success-soft text-success"
                  : "bg-primary-50 text-primary-700",
              )}
            >
              {phase === "success" ? (
                <CheckCircle2
                  className="size-6 motion-safe:animate-[ui-pop-in_0.25s_ease-out]"
                  aria-hidden
                />
              ) : (
                <ShieldCheck className="size-6" aria-hidden />
              )}
            </span>
            <h1 className="text-2xl font-bold tracking-tight">{t("title")}</h1>
            <p className="text-muted text-sm">{t("subtitle")}</p>
          </div>

          <form
            noValidate
            onSubmit={onSubmit}
            className="flex flex-col gap-4"
            data-testid="login-form"
          >
            {formError && <FormAlert>{errorText(formError)}</FormAlert>}
            <Input
              type="email"
              label={tf("email")}
              placeholder={tf("emailPlaceholder")}
              autoComplete="username"
              inputMode="email"
              autoFocus
              disabled={phase === "success"}
              error={errorText(errors.email?.message)}
              {...register("email")}
            />
            <PasswordInput
              label={tf("password")}
              autoComplete="current-password"
              showLabel={tf("showPassword")}
              hideLabel={tf("hidePassword")}
              disabled={phase === "success"}
              hint={
                capsLock ? (
                  <span
                    className="bg-accent-soft text-accent-soft-foreground inline-flex items-center gap-1.5 rounded-md px-2 py-0.5"
                    role="status"
                  >
                    <KeyRound className="size-3.5" aria-hidden />
                    {t("capsLock")}
                  </span>
                ) : undefined
              }
              error={errorText(errors.password?.message)}
              {...passwordField}
              onKeyDown={trackCapsLock}
              onKeyUp={trackCapsLock}
              onBlur={(event) => {
                setCapsLock(false);
                void passwordField.onBlur(event);
              }}
            />
            <Button
              type="submit"
              size="lg"
              loading={phase === "submitting"}
              disabled={busy}
              className={cn(
                "group mt-1 w-full",
                phase === "success" && "bg-success hover:bg-success disabled:opacity-100",
              )}
            >
              {phase === "success" ? (
                <>
                  <CheckCircle2 className="size-5" aria-hidden />
                  <span role="status">{t("success")}</span>
                </>
              ) : (
                <>
                  {t("submit")}
                  {phase === "idle" && (
                    <ArrowRight
                      className="size-4 transition-transform group-hover:translate-x-0.5"
                      aria-hidden
                    />
                  )}
                </>
              )}
            </Button>
          </form>

          {phase !== "success" && (
            <>
              <AuthDivider />
              <TelegramLoginPanel staffOnly onSignedIn={enterPanel} />
            </>
          )}

          <Link
            href={ROUTES.forgotPassword}
            className="text-link -my-2 inline-flex min-h-11 items-center justify-center text-sm font-medium hover:underline"
          >
            {tf("forgotLink")}
          </Link>
        </div>

        <Link
          href={ROUTES.home}
          className="enter text-muted hover:text-foreground mx-auto mt-6 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium transition-colors"
          style={{ ["--i" as string]: 2 }}
        >
          <ArrowLeft className="size-4" aria-hidden />
          {t("backToSite")}
        </Link>
      </main>
    </div>
  );
}
