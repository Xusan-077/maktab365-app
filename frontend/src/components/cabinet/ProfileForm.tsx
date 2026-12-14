"use client";

import { Controller, useWatch } from "react-hook-form";
import { GraduationCap, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { MultiSelect } from "@/components/ui/Select";
import { useProfileForm, useSubjectOptions } from "@/hooks/useProfileForm";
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

/** Sozlamalardagi profil formasi (onboarding — `OnboardingWizard`): rol (o'quvchi/o'qituvchi) va unga mos maydonlar. */
export function ProfileForm({ initial, defaultName = "", submitLabel, onSaved }: ProfileFormProps) {
  const t = useTranslations("onboarding");
  const subjectOptions = useSubjectOptions();
  const { form, save, lockedUntil, fieldError } = useProfileForm({ initial, defaultName, onSaved });
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = form;
  const role = useWatch({ control, name: "role" });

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
