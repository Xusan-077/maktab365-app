"use client";

import { useMemo } from "react";
import { yupResolver } from "@hookform/resolvers/yup";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { useForm, type Resolver } from "react-hook-form";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useToast } from "@/hooks/useToast";
import { ApiError, getApi } from "@/lib/api";
import { queryKeys } from "@/lib/api/query-keys";
import { pdfQueries } from "@/lib/pdf-books/queries";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { profileSchema, toProfileInput, OTHER_SCHOOL } from "@/lib/validation/profile";
import type { ProfileFormValues } from "@/lib/validation/profile";
import type { ProfileDraft, User, UserRole } from "@/types/user";

interface UseProfileFormOptions {
  /** Saqlangan qiymatlar; yangi foydalanuvchida `null` bo'lishi mumkin. */
  initial?: ProfileDraft | null;
  /** Profil yo'q bo'lsa ism uchun boshlang'ich qiymat (Google ismi). */
  defaultName?: string;
  /** Saqlangan roldan ustun turadigan boshlang'ich rol (kirish tugmasidagi tanlov). */
  role?: UserRole;
  /** Muvaffaqiyatli saqlangandan keyin. */
  onSaved?: (user: User) => void;
}

function defaultsFor(
  initial: ProfileDraft | null | undefined,
  defaultName: string,
  role?: UserRole,
): ProfileFormValues {
  const listed = initial?.schoolId;
  return {
    role: role ?? initial?.role ?? "student",
    name: initial?.name || defaultName,
    region: initial?.region ? String(initial.region) : "",
    district: initial?.district ? String(initial.district) : "",
    schoolId: listed ?? (initial?.schoolNumber ? OTHER_SCHOOL : ""),
    schoolNumber: initial?.schoolNumber ? String(initial.schoolNumber) : "",
    grade: initial?.grade,
    classLetter: initial?.classLetter,
    subjects: initial?.subjects ?? [],
    grades: (initial?.grades ?? []).map(String),
  };
}

export function useSubjectOptions() {
  const locale = useLocale() as Locale;
  const { data } = useQuery(pdfQueries.subjects());
  return useMemo(
    () =>
      (data ?? []).map((subject) => ({
        value: subject.slug,
        label: getLocalized(subject.title, locale),
      })),
    [data, locale],
  );
}

/** Profil formasining umumiy mantiqi (onboarding va sozlamalar): qiymatlar, tekshiruv, saqlash. */
export function useProfileForm({
  initial,
  defaultName = "",
  role,
  onSaved,
}: UseProfileFormOptions) {
  const t = useTranslations("onboarding");
  const format = useFormatter();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { update: updateSession } = useSession();

  const form = useForm<ProfileFormValues>({
    resolver: yupResolver(profileSchema) as unknown as Resolver<ProfileFormValues>,
    defaultValues: defaultsFor(initial, defaultName, role),
  });
  const lockedUntil =
    initial?.lockedUntil && format.dateTime(new Date(initial.lockedUntil), { dateStyle: "long" });

  const save = useMutation({
    mutationFn: async (values: ProfileFormValues) => {
      const user = await getApi().saveProfile(toProfileInput(values));
      // Proxy sessiyadagi rol/onboarding'ga tayanadi: navigatsiyadan oldin sessiya yangilansin.
      // `update()` argumentsiz GET qiladi (trigger yo'q) — shuning uchun ma'lumot beriladi.
      await updateSession({ refresh: "account" });
      return user;
    },
    onSuccess: (user) => {
      queryClient.setQueryData(queryKeys.me(), user);
      queryClient.removeQueries({ queryKey: queryKeys.profileDraft() });
      onSaved?.(user);
    },
    onError: (error) => {
      const locked = error instanceof ApiError && error.code === "school_change_locked";
      const title = locked ? t("locked", { date: lockedUntil || "" }) : t("saveFailed");
      toast({ variant: "error", title });
    },
  });

  const fieldError = (message?: string) =>
    message ? t(`errors.${message}` as "errors.nameRequired") : undefined;

  return { form, save, lockedUntil, fieldError };
}
