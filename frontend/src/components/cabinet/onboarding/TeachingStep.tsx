"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";
import { Controller, type UseFormReturn } from "react-hook-form";
import { Chip } from "@/components/ui/Chip";
import type { ProfileFormValues } from "@/lib/validation/profile";
import { GradeChips } from "../GradeChips";

interface TeachingStepProps {
  form: UseFormReturn<ProfileFormValues>;
  subjectOptions: { value: string; label: string }[];
  fieldError: (message?: string) => string | undefined;
}

/** O'qituvchi: fanlar va sinflar — ro'yxatsiz, bosib tanlanadi. */
export function TeachingStep({ form, subjectOptions, fieldError }: TeachingStepProps) {
  const t = useTranslations("onboarding");
  const errorId = useId();
  const { errors } = form.formState;
  const subjectsError = fieldError(errors.subjects?.message);

  return (
    <>
      <Controller
        control={form.control}
        name="subjects"
        render={({ field }) => (
          <fieldset
            className="flex flex-col gap-2"
            aria-describedby={subjectsError ? errorId : undefined}
          >
            <legend className="mb-1 text-sm font-medium">{t("subjectsLabel")}</legend>
            <div className="flex flex-wrap gap-2">
              {subjectOptions.map(({ value, label }) => {
                const selected = field.value.includes(value);
                return (
                  <Chip
                    key={value}
                    selected={selected}
                    onClick={() =>
                      field.onChange(
                        selected
                          ? field.value.filter((item) => item !== value)
                          : [...field.value, value],
                      )
                    }
                  >
                    {label}
                  </Chip>
                );
              })}
            </div>
            {subjectsError && (
              <p id={errorId} role="alert" className="text-danger text-sm">
                {subjectsError}
              </p>
            )}
          </fieldset>
        )}
      />
      <Controller
        control={form.control}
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
  );
}
