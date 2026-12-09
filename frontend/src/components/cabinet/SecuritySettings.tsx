"use client";

import { useState } from "react";
import { yupResolver } from "@hookform/resolvers/yup";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { FormAlert } from "@/components/auth/FormAlert";
import { Button } from "@/components/ui/Button";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { useAuthErrorText } from "@/hooks/useAuthErrorText";
import { IDENTITIES_KEY } from "@/hooks/useIdentities";
import { useToast } from "@/hooks/useToast";
import { authClient, errorCodeOf } from "@/lib/auth/client";
import {
  changePasswordSchema,
  fieldOfErrorCode,
  setPasswordSchema,
  type ChangePasswordValues,
  type SetPasswordValues,
} from "@/lib/validation/auth";

const EMPTY: ChangePasswordValues = { currentPassword: "", newPassword: "", passwordConfirm: "" };

export function ChangePasswordForm({ onDone }: { onDone?: () => void }) {
  const t = useTranslations("settings.security");
  const tf = useTranslations("authForm");
  const errorText = useAuthErrorText();
  const { toast } = useToast();
  const [formError, setFormError] = useState<string>();
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordValues>({
    resolver: yupResolver(changePasswordSchema),
    defaultValues: EMPTY,
  });

  const onSubmit = handleSubmit(async ({ currentPassword, newPassword }) => {
    setFormError(undefined);
    try {
      await authClient.changePassword({ currentPassword, newPassword });
      reset(EMPTY);
      toast({ variant: "success", title: t("changed"), description: t("changedHint") });
      onDone?.();
    } catch (error) {
      const code = errorCodeOf(error);
      const field = fieldOfErrorCode(code);
      if (field === "currentPassword") setError("currentPassword", { message: code });
      else if (field === "password") setError("newPassword", { message: code });
      else setFormError(code);
    }
  });

  const passwordProps = { showLabel: tf("showPassword"), hideLabel: tf("hidePassword") };

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
      {formError && <FormAlert>{errorText(formError)}</FormAlert>}
      <PasswordInput
        label={t("currentPassword")}
        autoComplete="current-password"
        error={errorText(errors.currentPassword?.message)}
        {...passwordProps}
        {...register("currentPassword")}
      />
      <PasswordInput
        label={t("newPassword")}
        autoComplete="new-password"
        hint={tf("passwordHint")}
        error={errorText(errors.newPassword?.message)}
        {...passwordProps}
        {...register("newPassword")}
      />
      <PasswordInput
        label={t("passwordConfirm")}
        autoComplete="new-password"
        error={errorText(errors.passwordConfirm?.message)}
        {...passwordProps}
        {...register("passwordConfirm")}
      />
      <div>
        <Button type="submit" loading={isSubmitting}>
          {t("submit")}
        </Button>
      </div>
    </form>
  );
}

/** Parolsiz akkaunt (Google / Telegram / email kodi) uchun birinchi parol. */
export function SetPasswordForm({ onDone }: { onDone?: () => void }) {
  const t = useTranslations("settings.security.setPassword");
  const tf = useTranslations("authForm");
  const errorText = useAuthErrorText();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string>();
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SetPasswordValues>({
    resolver: yupResolver(setPasswordSchema),
    defaultValues: { newPassword: "", passwordConfirm: "" },
  });

  const onSubmit = handleSubmit(async ({ newPassword }) => {
    setFormError(undefined);
    try {
      await authClient.setPassword(newPassword);
      reset();
      await queryClient.invalidateQueries({ queryKey: IDENTITIES_KEY });
      toast({ variant: "success", title: t("done") });
      onDone?.();
    } catch (error) {
      const code = errorCodeOf(error);
      if (fieldOfErrorCode(code) === "password") setError("newPassword", { message: code });
      else setFormError(code);
    }
  });

  const passwordProps = { showLabel: tf("showPassword"), hideLabel: tf("hidePassword") };

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4" data-testid="set-password">
      <p className="text-muted text-sm">{t("text")}</p>
      {formError && <FormAlert>{errorText(formError)}</FormAlert>}
      <PasswordInput
        label={t("newPassword")}
        autoComplete="new-password"
        hint={tf("passwordHint")}
        error={errorText(errors.newPassword?.message)}
        {...passwordProps}
        {...register("newPassword")}
      />
      <PasswordInput
        label={t("passwordConfirm")}
        autoComplete="new-password"
        error={errorText(errors.passwordConfirm?.message)}
        {...passwordProps}
        {...register("passwordConfirm")}
      />
      <div>
        <Button type="submit" loading={isSubmitting}>
          {t("submit")}
        </Button>
      </div>
    </form>
  );
}
