"use client";

import { Check, GraduationCap, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import type { UseFormReturn } from "react-hook-form";
import type { ProfileFormValues } from "@/lib/validation/profile";

const ROLES = [
  { value: "student", icon: UserRound, title: "roleStudent", perk: "studentPerk" },
  { value: "teacher", icon: GraduationCap, title: "roleTeacher", perk: "teacherPerk" },
] as const;

const PERKS = [1, 2, 3] as const;

/** Ikki katta karta: har birida shu rol nima qila olishi yozilgan. */
export function RoleStep({ form }: { form: UseFormReturn<ProfileFormValues> }) {
  const t = useTranslations("onboarding");

  return (
    <fieldset className="grid gap-3 sm:grid-cols-2">
      <legend className="sr-only">{t("roleLegend")}</legend>
      {ROLES.map(({ value, icon: Icon, title, perk }) => (
        <label
          key={value}
          className="group border-border bg-surface has-[:checked]:border-primary-600 has-[:checked]:bg-primary-soft rounded-ds-lg relative flex cursor-pointer flex-col gap-4 border-2 p-5 transition-[transform,border-color,background-color] hover:-translate-y-0.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--ring)] motion-reduce:hover:translate-y-0"
        >
          <input type="radio" value={value} className="sr-only" {...form.register("role")} />
          <span className="bg-primary-soft text-primary-600 group-has-[:checked]:bg-primary-600 flex size-14 items-center justify-center rounded-2xl transition-colors group-has-[:checked]:text-white">
            <Icon className="size-7" aria-hidden />
          </span>
          <span
            className="bg-primary-600 absolute top-4 right-4 hidden size-6 items-center justify-center rounded-full text-white group-has-[:checked]:flex motion-safe:animate-[ui-pop-in_0.2s_ease-out]"
            aria-hidden
          >
            <Check className="size-4" />
          </span>
          <span className="text-lg font-semibold">{t(title)}</span>
          <span className="text-muted flex flex-col gap-1.5 text-sm">
            {PERKS.map((n) => (
              <span key={n} className="flex gap-2">
                <Check className="text-primary-600 mt-0.5 size-4 shrink-0" aria-hidden />
                {t(`wizard.${perk}${n}`)}
              </span>
            ))}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
