"use client";

import { useState } from "react";
import { yupResolver } from "@hookform/resolvers/yup";
import { useQueryClient } from "@tanstack/react-query";
import { BadgeCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { FormAlert } from "@/components/auth/FormAlert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ApiError, getApi } from "@/lib/api";
import { queryKeys } from "@/lib/api/query-keys";
import { createContactSchema, type ContactFormValues } from "@/lib/validation/contact";
import type { ContactInfo } from "@/types/user";

const FIELD_OF: Record<string, keyof ContactFormValues> = {
  contact_phone: "phone",
  contact_email: "email",
};

/** Tasdiqlangan (o'zgartirib bo'lmaydigan) kirish ma'lumoti. */
function Verified({ label, value }: { label: string; value: string }) {
  return (
    <p className="bg-subtle flex items-center gap-2 rounded-xl px-3 py-2 text-sm">
      <BadgeCheck className="text-success size-4 shrink-0" aria-hidden />
      <span className="text-muted">{label}:</span>
      <span className="min-w-0 truncate font-medium">{value}</span>
    </p>
  );
}

/** Ixtiyoriy telefon va email: tasdiqlash shart emas, bo'sh qoldirilsa olib tashlanadi. */
export function ContactForm({ initial, onSaved }: { initial: ContactInfo; onSaved: () => void }) {
  const t = useTranslations("settings.contact");
  const queryClient = useQueryClient();
  const [failed, setFailed] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormValues>({
    resolver: yupResolver(createContactSchema()),
    defaultValues: { phone: initial.phone, email: initial.email },
  });

  const onSubmit = handleSubmit(async ({ phone, email }) => {
    setFailed(false);
    try {
      await getApi().updateProfile({ contactPhone: phone, contactEmail: email });
      await queryClient.invalidateQueries({ queryKey: queryKeys.profileDraft() });
      onSaved();
    } catch (error) {
      const fields = error instanceof ApiError ? Object.keys(error.details ?? {}) : [];
      const known = fields.map((key) => FIELD_OF[key]).filter(Boolean);
      if (known.length === 0) setFailed(true);
      for (const field of known) setError(field, { message: field });
    }
  });

  const errorOf = (field: keyof ContactFormValues) =>
    errors[field] ? t(`errors.${field}`) : undefined;

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4" data-testid="contact-form">
      <p className="text-muted text-sm">{t("hint")}</p>
      {(initial.verifiedPhone || initial.loginEmail) && (
        <div className="flex flex-col gap-2">
          {initial.verifiedPhone && (
            <Verified label={t("verifiedPhone")} value={initial.verifiedPhone} />
          )}
          {initial.loginEmail && <Verified label={t("loginEmail")} value={initial.loginEmail} />}
        </div>
      )}
      {failed && <FormAlert>{t("failed")}</FormAlert>}
      <Input
        label={t("phone")}
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="+998 90 123 45 67"
        error={errorOf("phone")}
        {...register("phone")}
      />
      <Input
        label={t("email")}
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder={t("emailPlaceholder")}
        error={errorOf("email")}
        {...register("email")}
      />
      <Button type="submit" loading={isSubmitting} className="self-end">
        {t("save")}
      </Button>
    </form>
  );
}
