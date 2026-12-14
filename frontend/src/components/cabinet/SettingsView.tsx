"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import {
  AArrowUp,
  CircleUserRound,
  Info,
  KeyRound,
  Languages,
  LogOut,
  MonitorSmartphone,
  Moon,
  Phone,
  ShieldCheck,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { apiQueries } from "@/lib/api/queries";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { useIdentities } from "@/hooks/useIdentities";
import { useLocaleSwitch } from "@/hooks/useLocaleSwitch";
import { useMe } from "@/hooks/useMe";
import { useToast } from "@/hooks/useToast";
import { authClient } from "@/lib/auth/client";
import { locales, type Locale } from "@/lib/i18n/config";
import { useRouter } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { TEXT_SIZES, THEMES } from "@/lib/utils/preferences";
import { dashboardPath } from "@/lib/utils/routes";
import { usePreferencesStore } from "@/stores/preferences.store";
import { AccountDataActions } from "./AccountDataActions";
import { ContactForm } from "./ContactForm";
import { LinkedIdentities } from "./LinkedIdentities";
import { ProfileForm } from "./ProfileForm";
import { ChangePasswordForm, SetPasswordForm } from "./SecuritySettings";
import { SettingsDialog, SettingsGroup, SettingsRow } from "./settings/SettingsList";

type DialogId =
  | "profile"
  | "contact"
  | "language"
  | "theme"
  | "textSize"
  | "methods"
  | "password"
  | "logoutAll"
  | "about"
  | "signOut";

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "?";

const TEXT_SAMPLE = { s: "text-sm", m: "text-base", l: "text-lg" } as const;

/**
 * Sozlamalar: tepada profil kartasi, pastda guruhlangan ro'yxatlar. Har qator o'z modalini ochadi
 * (telefonda pastdan chiqadigan sheet) — sahifaning o'zi uzun formalarsiz, qisqa va tushunarli.
 */
/** `?tahrir=profil` — profil oynasi ochiq holda (reytingdagi «Profilni to'ldirish»dan). */
export function SettingsView({
  googleClientId,
  openProfile = false,
}: {
  googleClientId?: string;
  openProfile?: boolean;
}) {
  const t = useTranslations("settings");
  const tt = useTranslations("theme");
  const tl = useTranslations("language");
  const tz = useTranslations("textSize");
  const tc = useTranslations("settings.contact");
  const ts = useTranslations("settings.security");
  const locale = useLocale() as Locale;
  const { data: me } = useMe();
  const draft = useQuery({ ...apiQueries.profileDraft(), enabled: Boolean(me) });
  const { data: identities } = useIdentities();
  const { toast } = useToast();
  const router = useRouter();
  const { switchTo, pending: switching } = useLocaleSwitch();
  const theme = usePreferencesStore((state) => state.theme);
  const setTheme = usePreferencesStore((state) => state.setTheme);
  const textSize = usePreferencesStore((state) => state.textSize);
  const setTextSize = usePreferencesStore((state) => state.setTextSize);

  const [dialog, setDialog] = useState<DialogId | null>(openProfile ? "profile" : null);
  const [loggingOut, setLoggingOut] = useState(false);
  const close = (open: boolean) => !open && !loggingOut && setDialog(null);

  const logoutAll = async () => {
    setLoggingOut(true);
    try {
      await authClient.logoutAll();
      await signOut({ redirectTo: `/${locale}` });
    } catch {
      toast({ variant: "error", title: ts("logoutAllFailed") });
      setLoggingOut(false);
    }
  };

  const hasPassword = identities?.has_password;
  const contact = draft.data?.contact;
  const contactValue = contact
    ? [contact.phone || contact.verifiedPhone, contact.email || contact.loginEmail]
        .filter(Boolean)
        .join(" · ") || tc("notSet")
    : undefined;
  const roleLabel = me ? t(`role.${me.role}`) : undefined;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <PageHeader title={t("title")} />

      <button
        type="button"
        onClick={() => setDialog("profile")}
        data-testid="settings-profile"
        className="border-border bg-surface hover:bg-subtle flex items-center gap-4 rounded-2xl border p-4 text-left shadow-xs transition-colors"
      >
        <span
          aria-hidden
          className="bg-primary-600 flex size-16 shrink-0 items-center justify-center rounded-full text-xl font-semibold text-white"
        >
          {me ? initialsOf(me.name) : <CircleUserRound className="size-8" />}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-lg font-semibold">{me?.name ?? t("profile")}</span>
          <span className="text-muted truncate text-sm">
            {[roleLabel, t("profileHint")].filter(Boolean).join(" · ")}
          </span>
        </span>
        <span aria-hidden className="text-muted text-xl">
          ›
        </span>
      </button>

      <SettingsGroup label={tc("title")}>
        <SettingsRow
          icon={Phone}
          tone="green"
          label={tc("row")}
          value={contactValue}
          onClick={() => setDialog("contact")}
          testId="settings-contact"
        />
      </SettingsGroup>

      <SettingsGroup label={t("appearance")}>
        <SettingsRow
          icon={Languages}
          tone="blue"
          label={t("language")}
          value={tl(`names.${locale}`)}
          onClick={() => setDialog("language")}
        />
        <SettingsRow
          icon={Moon}
          tone="purple"
          label={t("theme")}
          value={tt(theme)}
          onClick={() => setDialog("theme")}
        />
        <SettingsRow
          icon={AArrowUp}
          tone="amber"
          label={t("textSize")}
          value={tz(textSize)}
          onClick={() => setDialog("textSize")}
        />
      </SettingsGroup>

      <SettingsGroup label={ts("title")}>
        <SettingsRow
          icon={ShieldCheck}
          tone="green"
          label={ts("methods.title")}
          value={
            identities ? ts("methods.count", { count: identities.identities.length }) : undefined
          }
          onClick={() => setDialog("methods")}
          testId="settings-methods"
        />
        <SettingsRow
          icon={KeyRound}
          tone="teal"
          label={hasPassword === false ? ts("setPassword.title") : ts("changePassword")}
          value={
            hasPassword === undefined
              ? undefined
              : hasPassword
                ? ts("passwordSet")
                : ts("passwordNotSet")
          }
          onClick={() => setDialog("password")}
          testId="settings-password"
        />
        <SettingsRow
          icon={MonitorSmartphone}
          tone="gray"
          label={ts("logoutAll")}
          onClick={() => setDialog("logoutAll")}
        />
      </SettingsGroup>

      <SettingsGroup>
        <SettingsRow
          icon={Info}
          tone="blue"
          label={t("about.title")}
          onClick={() => setDialog("about")}
        />
      </SettingsGroup>

      <SettingsGroup label={t("account")}>
        <SettingsRow
          icon={LogOut}
          tone="gray"
          label={t("signOut")}
          onClick={() => setDialog("signOut")}
          noChevron
        />
        <AccountDataActions />
      </SettingsGroup>

      {/* Profil */}
      <SettingsDialog open={dialog === "profile"} onOpenChange={close} title={t("profile")}>
        {/* Forma boshlang'ich qiymatlarni bir marta oladi: profil kelgach quriladi. */}
        {draft.data && (
          <ProfileForm
            key={`${draft.data.role}-${draft.data.name}`}
            initial={draft.data}
            submitLabel={t("save")}
            onSaved={(user) => {
              toast({ variant: "success", title: t("saved") });
              setDialog(null);
              if (me && user.role !== me.role) router.replace(dashboardPath(user.role));
            }}
          />
        )}
      </SettingsDialog>

      {/* Aloqa: ixtiyoriy telefon va email */}
      <SettingsDialog open={dialog === "contact"} onOpenChange={close} title={tc("title")}>
        {contact && (
          <ContactForm
            initial={contact}
            onSaved={() => {
              toast({ variant: "success", title: t("saved") });
              setDialog(null);
            }}
          />
        )}
      </SettingsDialog>

      {/* Til */}
      <SettingsDialog open={dialog === "language"} onOpenChange={close} title={t("language")}>
        <SettingsGroup>
          {locales.map((value) => (
            <SettingsRow
              key={value}
              label={tl(`names.${value}`)}
              checked={value === locale}
              disabled={switching}
              onClick={() => {
                setDialog(null);
                if (value !== locale) switchTo(value);
              }}
            />
          ))}
        </SettingsGroup>
      </SettingsDialog>

      {/* Mavzu */}
      <SettingsDialog open={dialog === "theme"} onOpenChange={close} title={t("theme")}>
        <SettingsGroup>
          {THEMES.map((value) => (
            <SettingsRow
              key={value}
              label={tt(value)}
              checked={theme === value}
              onClick={() => {
                setTheme(value);
                setDialog(null);
              }}
            />
          ))}
        </SettingsGroup>
      </SettingsDialog>

      {/* Matn hajmi */}
      <SettingsDialog open={dialog === "textSize"} onOpenChange={close} title={t("textSize")}>
        <SettingsGroup>
          {TEXT_SIZES.map((value) => (
            <SettingsRow
              key={value}
              label={tz(value)}
              value={<span className={cn("font-semibold", TEXT_SAMPLE[value])}>Aa</span>}
              checked={textSize === value}
              onClick={() => {
                setTextSize(value);
                setDialog(null);
              }}
            />
          ))}
        </SettingsGroup>
      </SettingsDialog>

      {/* Kirish usullari */}
      <SettingsDialog
        open={dialog === "methods"}
        onOpenChange={close}
        title={ts("methods.title")}
        description={ts("methods.text")}
      >
        <LinkedIdentities googleClientId={googleClientId} />
      </SettingsDialog>

      {/* Parol */}
      <SettingsDialog
        open={dialog === "password"}
        onOpenChange={close}
        title={hasPassword === false ? ts("setPassword.title") : ts("changePassword")}
      >
        {hasPassword === false ? (
          <SetPasswordForm onDone={() => setDialog(null)} />
        ) : (
          <ChangePasswordForm onDone={() => setDialog(null)} />
        )}
      </SettingsDialog>

      {/* Barcha qurilmalardan chiqish */}
      <SettingsDialog
        open={dialog === "logoutAll"}
        onOpenChange={close}
        title={ts("logoutAllTitle")}
        description={ts("logoutAllHint")}
      >
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" disabled={loggingOut} onClick={() => setDialog(null)}>
            {t("cancel")}
          </Button>
          <Button loading={loggingOut} onClick={() => void logoutAll()}>
            <LogOut className="size-4" aria-hidden />
            {ts("logoutAll")}
          </Button>
        </div>
      </SettingsDialog>

      {/* Loyiha haqida */}
      <SettingsDialog open={dialog === "about"} onOpenChange={close} title={t("about.title")}>
        <p className="text-muted">{t("about.text")}</p>
        <ul className="text-muted flex list-disc flex-col gap-1 pl-5">
          <li>{t("about.free")}</li>
          <li>{t("about.topics")}</li>
          <li>{t("about.languages")}</li>
        </ul>
      </SettingsDialog>

      {/* Akkauntdan chiqish */}
      <SettingsDialog
        open={dialog === "signOut"}
        onOpenChange={close}
        title={t("signOutTitle")}
        description={t("signOutText")}
      >
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={() => setDialog(null)}>
            {t("cancel")}
          </Button>
          <Button onClick={() => void signOut({ redirectTo: `/${locale}` })}>
            <LogOut className="size-4" aria-hidden />
            {t("confirmSignOut")}
          </Button>
        </div>
      </SettingsDialog>
    </div>
  );
}
