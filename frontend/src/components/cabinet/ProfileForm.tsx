"use client";

import { useMemo } from "react";
import { yupResolver } from "@hookform/resolvers/yup";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { Controller, useForm, useWatch, type Resolver } from "react-hook-form";
import { GraduationCap, UserRound } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { MultiSelect } from "@/components/ui/Select";
import { useToast } from "@/hooks/useToast";
import { ApiError, getApi } from "@/lib/api";
import { queryKeys } from "@/lib/api/query-keys";
import { pdfQueries } from "@/lib/pdf-books/queries";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import {
  OTHER_SCHOOL,
  profileSchema,
  toProfileInput,
  type ProfileFormValues,
} from "@/lib/validation/profile";
import type { ProfileDraft, User } from "@/types/user";
import { ClassLetterChips } from "./ClassLetterChips";
import { GradeChips } from "./GradeChips";
import { SchoolFields } from "./SchoolFields";

export interface ProfileFormProps {
  /** Saqlangan qiymatlar; yangi foydalanuvchida `null` bo'lishi mumkin. */
  initial?: ProfileDraft | null;
  /** Profil yo'q bo'lsa ism uchun boshlang'ich qiymat (Google ismi). */
  defaultName?: string;
  submitLabel: string;
  /** Muvaffaqiyatli saqlangandan keyin. */
  onSaved?: (user: User) => void;
}

const cardClasses =
  "border-border bg-surface hover:bg-subtle has-[:checked]:border-primary-600 has-[:checked]:bg-primary-soft has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--ring)] flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors";

function defaultsFor(
  initial: ProfileDraft | null | undefined,
  defaultName: string,
): ProfileFormValues {
  const listed = initial?.schoolId;
  return {
    role: initial?.role ?? "student",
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

/** Onboarding va sozlamalar uchun umumiy forma: rol (o'quvchi/o'qituvchi) va unga mos maydonlar. */
export function ProfileForm({ initial, defaultName = "", submitLabel, onSaved }: ProfileFormProps) {
  const t = useTranslations("onboarding");
  const locale = useLocale() as Locale;
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { update: updateSession } = useSession();
  const { data: subjects } = useQuery(pdfQueries.subjects());
  const subjectOptions = useMemo(
    () =>
      (subjects ?? []).map((subject) => ({
        value: subject.slug,
        label: getLocalized(subject.title, locale),
      })),
    [subjects, locale],
  );

  const form = useForm<ProfileFormValues>({
    resolver: yupResolver(profileSchema) as unknown as Resolver<ProfileFormValues>,
    defaultValues: defaultsFor(initial, defaultName),
  });
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = form;
  const format = useFormatter();
  const lockedUntil =
    initial?.lockedUntil && format.dateTime(new Date(initial.lockedUntil), { dateStyle: "long" });
  const role = useWatch({ control, name: "role" });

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

  return (
    <form
      noValidate
      onSubmit={handleSubmit((values) => save.mutate(values))}
      className="flex flex-col gap-6"
    >
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-base font-semibold">{t("roleLegend")}</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={cardClasses}>
            <input type="radio" value="student" className="sr-only" {...register("role")} />
            <UserRound className="text-primary-600 mt-0.5 size-5 shrink-0" aria-hidden />
            <span>
              <span className="block font-semibold">{t("roleStudent")}</span>
              <span className="text-muted block text-sm">{t("roleStudentHint")}</span>
            </span>
          </label>
          <label className={cardClasses}>
            <input type="radio" value="teacher" className="sr-only" {...register("role")} />
            <GraduationCap className="text-primary-600 mt-0.5 size-5 shrink-0" aria-hidden />
            <span>
              <span className="block font-semibold">{t("roleTeacher")}</span>
              <span className="text-muted block text-sm">{t("roleTeacherHint")}</span>
            </span>
          </label>
        </div>
      </fieldset>

      <Input
        label={t("nameLabel")}
        hint={t("nameHint")}
        autoComplete="name"
        error={fieldError(errors.name?.message)}
        {...register("name")}
      />

      {lockedUntil && <p className="text-muted text-sm">{t("locked", { date: lockedUntil })}</p>}
      <SchoolFields form={form} />

      {role === "student" ? (
        <>
          <Controller
            control={control}
            name="grade"
            render={({ field }) => (
              <GradeChips
                label={t("gradeLabel")}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                error={fieldError(errors.grade?.message)}
              />
            )}
          />
          <Controller
            control={control}
            name="classLetter"
            render={({ field }) => (
              <ClassLetterChips
                value={field.value}
                onChange={field.onChange}
                error={fieldError(errors.classLetter?.message)}
              />
            )}
          />
        </>
      ) : (
        <>
          <Controller
            control={control}
            name="subjects"
            render={({ field }) => (
              <MultiSelect
                ref={field.ref}
                name={field.name}
                label={t("subjectsLabel")}
                placeholder={t("subjectsPlaceholder")}
                options={subjectOptions}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                error={fieldError(errors.subjects?.message)}
              />
            )}
          />
          <Controller
            control={control}
            name="grades"
            render={({ field }) => (
              <GradeChips
                multiple
                label={t("gradesLabel")}
                value={field.value.map(Number)}
                onChange={field.onChange}
                onBlur={field.onBlur}
                error={fieldError(errors.grades?.message)}
              />
            )}
          />
        </>
      )}

      <div>
        <Button type="submit" size="lg" loading={save.isPending}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
