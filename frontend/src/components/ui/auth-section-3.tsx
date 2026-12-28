"use client";

import { useState, type ReactNode } from "react";
import { yupResolver } from "@hookform/resolvers/yup";
import { CheckCircle2, Eye, EyeOff } from "lucide-react";
import { m } from "framer-motion";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { Logo } from "@/components/layout/Logo";
import { useAuthErrorText } from "@/hooks/useAuthErrorText";
import { cn } from "@/lib/utils/cn";
import { loginSchema, type LoginValues } from "@/lib/validation/auth";
import { Spinner } from "@/components/ui/Spinner";

const FlutedGlass = dynamic(
  () => import("@paper-design/shaders-react").then((mod) => mod.FlutedGlass),
  { ssr: false },
);

const PREVIEW_ROWS = [
  { key: "topics", width: 78 },
  { key: "tests", width: 55 },
  { key: "games", width: 40 },
  { key: "decks", width: 65 },
] as const;

export interface AuthSectionThreeProps {
  /** Xatoda `Error(message)` tashlaydi — matn formada ko'rsatiladi. */
  onSubmit: (values: LoginValues) => Promise<void>;
  /** Muvaffaqiyat: tugma «Kirildi» holatiga o'tadi, forma qulflanadi. */
  done?: boolean;
  /** Forma ustida (kirish usuli tanlagichi). */
  header?: ReactNode;
  /** `showAlternative` bo'lsa formaning o'rniga ko'rsatiladi (masalan, Telegram). */
  alternative?: ReactNode;
  showAlternative?: boolean;
  /** Forma ostidagi havolalar. */
  footer?: ReactNode;
  /** Tepa o'ng burchak (til va rejim). */
  toolbar?: ReactNode;
  mainId?: string;
}

export default function AuthSectionThree({
  onSubmit,
  done = false,
  header,
  alternative,
  showAlternative = false,
  footer,
  toolbar,
  mainId,
}: AuthSectionThreeProps) {
  const t = useTranslations("login");
  const tf = useTranslations("authForm");
  const errorText = useAuthErrorText();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: yupResolver(loginSchema),
    mode: "onTouched",
    defaultValues: { email: "", password: "" },
  });

  const submit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      await onSubmit(values);
    } catch (error) {
      setServerError(error instanceof Error ? error.message : (errorText("unknown") ?? null));
    }
  });
  const busy = isSubmitting || done;

  return (
    <section className="bg-background text-foreground min-h-dvh p-3 antialiased">
      <div className="grid min-h-[calc(100dvh-1.5rem)] gap-3 lg:grid-cols-[0.94fr_1.06fr]">
        <main
          id={mainId}
          tabIndex={-1}
          data-testid="login-card"
          data-phase={done ? "success" : isSubmitting ? "submitting" : "idle"}
          className="border-border bg-surface relative flex items-center justify-center rounded-2xl border px-6 pt-24 pb-12 focus:outline-none lg:px-14 lg:py-16 xl:px-20"
        >
          {toolbar && (
            <div className="absolute top-4 right-4 left-6 flex justify-end">{toolbar}</div>
          )}
          <div className="mx-auto w-full max-w-[420px]">
            <Logo height={30} />
            <h1 className="mt-8 text-3xl font-semibold tracking-tight sm:text-4xl">{t("title")}</h1>
            <p className="text-muted mt-2 text-sm">{t("subtitle")}</p>

            {header && <div className="mt-6">{header}</div>}

            {showAlternative ? (
              <div className="mt-6">{alternative}</div>
            ) : (
              <form
                id="login-panel-password"
                role="tabpanel"
                aria-labelledby="login-panel-password-tab"
                onSubmit={submit}
                noValidate
                data-testid="login-form"
                className="mt-6 space-y-4"
              >
                <Field
                  label={tf("email")}
                  error={errorText(errors.email?.message)}
                  htmlFor="login-email"
                >
                  <input
                    id="login-email"
                    {...register("email")}
                    type="email"
                    inputMode="email"
                    autoComplete="username"
                    placeholder={tf("emailPlaceholder")}
                    disabled={busy}
                    aria-invalid={!!errors.email}
                    className="placeholder:text-muted/70 w-full bg-transparent text-sm outline-none"
                  />
                </Field>

                <Field
                  label={tf("password")}
                  error={errorText(errors.password?.message)}
                  htmlFor="login-password"
                >
                  <input
                    id="login-password"
                    {...register("password")}
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    disabled={busy}
                    aria-invalid={!!errors.password}
                    className="w-full bg-transparent pr-9 text-sm outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? tf("hidePassword") : tf("showPassword")}
                    className="text-muted hover:text-foreground absolute right-1 inline-flex size-9 items-center justify-center rounded-md"
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" aria-hidden />
                    ) : (
                      <Eye className="size-4" aria-hidden />
                    )}
                  </button>
                </Field>

                {serverError && (
                  <p
                    role="alert"
                    className="border-danger/40 bg-danger-soft text-danger-soft-foreground rounded-lg border px-3.5 py-2.5 text-sm"
                  >
                    {serverError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className={cn(
                    "mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-lg text-sm font-medium text-white transition-colors disabled:cursor-not-allowed",
                    done ? "bg-success" : "bg-primary-600 hover:bg-primary-700 disabled:opacity-60",
                  )}
                >
                  {done ? (
                    <>
                      <CheckCircle2 className="size-4" aria-hidden />
                      <span role="status">{t("success")}</span>
                    </>
                  ) : (
                    <>
                      {isSubmitting && <Spinner className="size-4" />}
                      {t("submit")}
                    </>
                  )}
                </button>
              </form>
            )}

            {footer && <div className="mt-4 flex flex-col items-center gap-1">{footer}</div>}
          </div>
        </main>

        <BrandPanel />
      </div>
    </section>
  );
}

function BrandPanel() {
  const t = useTranslations("login");
  return (
    <aside
      aria-hidden
      className="from-primary-800 via-primary-600 to-primary-400 relative hidden min-h-0 flex-col overflow-hidden rounded-2xl bg-gradient-to-b p-16 text-white lg:flex"
    >
      <div className="pointer-events-none absolute inset-0 z-0">
        <FlutedGlass
          size={0.89}
          shape="lines"
          angle={0}
          distortionShape="prism"
          distortion={0.5}
          shift={0}
          blur={0}
          edges={0.25}
          stretch={0}
          scale={1.11}
          fit="cover"
          highlights={0.1}
          shadows={0.2}
          grainMixer={0.1}
          grainOverlay={0.1}
          colorBack="#00000000"
          colorHighlight="#FFFFFF"
          colorShadow="#000000"
          className="h-full w-full bg-transparent"
        />
      </div>

      <div className="relative z-10 h-full w-full">
        <m.div
          initial={{ opacity: 0, y: 18, filter: "blur(8px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="max-w-[460px] pt-12"
        >
          <h2 className="text-[34px] leading-tight font-light tracking-[-0.035em]">
            {t("heroTitle")}
          </h2>
          <p className="mt-4 text-sm text-white/70">{t("heroText")}</p>
        </m.div>

        <m.div
          initial={{ opacity: 0, y: 72, filter: "blur(10px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ duration: 1, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="absolute -bottom-24 left-[12%] w-[105%] -rotate-3 rounded-2xl border border-white/15 bg-black/40 p-2 shadow-[0_30px_90px_rgba(0,0,0,0.4)] backdrop-blur-xl"
        >
          <div className="rounded-xl border border-white/10 bg-black/50 p-5">
            <div className="mb-4 flex gap-1.5">
              <span className="size-2 rounded-full bg-white/35" />
              <span className="size-2 rounded-full bg-white/25" />
              <span className="size-2 rounded-full bg-white/15" />
            </div>
            <div className="space-y-3">
              {PREVIEW_ROWS.map((row) => (
                <div key={row.key} className="flex items-center gap-3">
                  <span className="w-24 text-xs text-white/60">{t(`preview.${row.key}`)}</span>
                  <div className="h-2 flex-1 rounded-full bg-white/10">
                    <div
                      className="h-2 rounded-full bg-white/50"
                      style={{ width: `${row.width}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </m.div>
      </div>
    </aside>
  );
}

function Field({
  label,
  error,
  htmlFor,
  children,
}: {
  label: string;
  error?: string;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div className="w-full space-y-1.5 text-left">
      <label htmlFor={htmlFor} className="text-muted text-xs font-semibold">
        {label}
      </label>
      <div
        className={cn(
          "bg-background focus-within:ring-ring/40 relative flex h-11 items-center rounded-lg border px-3.5 focus-within:ring-4",
          error ? "border-danger" : "border-border",
        )}
      >
        {children}
      </div>
      {error && <p className="text-danger text-xs">{error}</p>}
    </div>
  );
}
