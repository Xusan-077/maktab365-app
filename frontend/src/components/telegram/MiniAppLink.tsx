"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { isLinkCode } from "@/lib/telegram/mini-app";

export type LinkInput = { code: string } | { email: string; password: string };

interface Props {
  busy: boolean;
  error: string | null;
  /** Yangi akkaunt ochish (`panel=any|site` da). */
  onCreate: () => void;
  onLink: (input: LinkInput) => void;
}

/** Ulanmagan Telegram: saytdagi kod yoki email+parol bilan ulash, yoki yangi akkaunt. */
export function MiniAppLink({ busy, error, onCreate, onLink }: Props) {
  const t = useTranslations("miniApp");
  const [mode, setMode] = useState<"choice" | "code" | "password">("choice");
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (mode === "code" && isLinkCode(code)) onLink({ code });
    if (mode === "password" && email && password) onLink({ email, password });
  };

  return (
    <div className="space-y-5" data-testid="mini-app-link">
      <div className="space-y-1 text-center">
        <h1 className="text-xl font-semibold">{t("link.title")}</h1>
        <p className="text-muted text-sm">{t("link.text")}</p>
      </div>
      {error && (
        <p role="alert" className="text-danger bg-danger-soft rounded-lg px-3 py-2 text-sm">
          {t(`errors.${t.has(`errors.${error}`) ? error : "unknown"}`)}
        </p>
      )}
      {mode === "choice" ? (
        <div className="space-y-3">
          <Button className="w-full" size="lg" onClick={() => setMode("code")} disabled={busy}>
            {t("link.existing")}
          </Button>
          <Button
            className="w-full"
            size="lg"
            variant="secondary"
            onClick={onCreate}
            loading={busy}
          >
            {t("link.create")}
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {mode === "code" ? (
            <>
              <Input
                label={t("link.codeLabel")}
                hint={t("link.codeHint")}
                value={code}
                onChange={(event) => setCode(event.target.value)}
                autoComplete="one-time-code"
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                maxLength={12}
                inputMode="text"
                className="text-center font-mono text-lg tracking-widest uppercase"
              />
              <Button
                type="submit"
                className="w-full"
                size="lg"
                loading={busy}
                disabled={!isLinkCode(code)}
              >
                {t("link.submit")}
              </Button>
              <Button
                type="button"
                variant="link"
                className="w-full"
                onClick={() => setMode("password")}
              >
                {t("link.passwordTitle")}
              </Button>
            </>
          ) : (
            <>
              <Input
                label={t("link.email")}
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="username"
              />
              <Input
                label={t("link.password")}
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
              />
              <Button
                type="submit"
                className="w-full"
                size="lg"
                loading={busy}
                disabled={!email || !password}
              >
                {t("link.submit")}
              </Button>
              <Button
                type="button"
                variant="link"
                className="w-full"
                onClick={() => setMode("code")}
              >
                {t("link.codeTitle")}
              </Button>
            </>
          )}
          <Button
            type="button"
            variant="ghost"
            className="w-full"
            onClick={() => setMode("choice")}
            disabled={busy}
          >
            {t("back")}
          </Button>
          <p className="text-muted text-center text-xs">{t("link.oneTime")}</p>
        </form>
      )}
    </div>
  );
}
