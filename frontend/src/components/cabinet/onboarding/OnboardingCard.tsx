"use client";

import { useQuery } from "@tanstack/react-query";
import { useWatch, type UseFormReturn } from "react-hook-form";
import { GraduationCap, UserRound } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { schoolQueries } from "@/lib/schools/api";
import { cn } from "@/lib/utils/cn";
import { OTHER_SCHOOL, publicName, type ProfileFormValues } from "@/lib/validation/profile";

interface OnboardingCardProps {
  form: UseFormReturn<ProfileFormValues>;
  subjectOptions: { value: string; label: string }[];
}

/** Javoblar bilan jonli to'lib boradigan «karta»; bo'sh joylar uzuq chiziq bilan ko'rinadi. */
export function OnboardingCard({ form, subjectOptions }: OnboardingCardProps) {
  const t = useTranslations("onboarding");
  const [role, name, grade, classLetter, subjects, grades] = useWatch({
    control: form.control,
    name: ["role", "name", "grade", "classLetter", "subjects", "grades"],
  });
  const school = useSchoolLine(form);
  const student = role === "student";
  const Icon = student ? UserRound : GraduationCap;
  const letter = classLetter && classLetter !== "other" ? classLetter : "";
  const classValue = grade ? [grade, letter].filter(Boolean).join("-") : "";
  const subjectNames = subjectOptions
    .filter((option) => subjects.includes(option.value))
    .map((option) => option.label);
  const gradeList = grades.map(Number).sort((a, b) => a - b);

  return (
    <aside
      aria-label={t("wizard.cardLabel")}
      data-testid="onboarding-card"
      className="bg-primary-600 rounded-ds-lg flex flex-col gap-3 p-5 text-white shadow-lg md:sticky md:top-6 md:gap-5 md:p-6"
    >
      <p className="flex items-center gap-2 text-sm font-medium">
        <Icon className="size-5" aria-hidden />
        {t(student ? "roleStudent" : "roleTeacher")}
      </p>
      <Line
        value={name?.trim()}
        placeholder={t("wizard.cardName")}
        className="text-xl font-semibold"
      />
      <Line value={school} placeholder={t("wizard.cardSchool")} className="text-sm" />
      {student ? (
        <Line
          value={classValue}
          placeholder={t("wizard.cardClass")}
          className="text-4xl font-bold tracking-tight tabular-nums md:text-6xl"
        />
      ) : (
        <>
          <Line
            value={subjectNames.join(", ")}
            placeholder={t("wizard.cardSubjects")}
            className="text-lg font-semibold"
          />
          <Line
            value={gradeList.join(", ")}
            placeholder={t("wizard.cardGrades")}
            className="text-2xl font-bold tabular-nums"
          />
        </>
      )}
      {student && publicName(name) && (
        <p className="border-t border-white/25 pt-3 text-sm">
          {t("wizard.ratingPreview", { name: publicName(name) })}
        </p>
      )}
    </aside>
  );
}

/** To'lganda bir marta «paydo bo'ladi»: kalit faqat bo'sh/to'liq holatiga bog'liq. */
function Line({
  value,
  placeholder,
  className,
}: {
  value?: string;
  placeholder: string;
  className?: string;
}) {
  if (!value) {
    return (
      <p className="rounded-md border border-dashed border-white/40 px-3 py-1.5 text-sm text-white/75">
        {placeholder}
      </p>
    );
  }
  return (
    <p
      key="filled"
      className={cn("break-words motion-safe:animate-[ui-pop-in_0.25s_ease-out]", className)}
    >
      {value}
    </p>
  );
}

/** «12-maktab, Chilonzor tumani» ko'rinishidagi qator (tuman tanlanmaguncha bo'sh). */
function useSchoolLine(form: UseFormReturn<ProfileFormValues>): string {
  const t = useTranslations("onboarding");
  const locale = useLocale() as Locale;
  const [region, district, schoolId, schoolNumber] = useWatch({
    control: form.control,
    name: ["region", "district", "schoolId", "schoolNumber"],
  });
  const { data: regions } = useQuery(schoolQueries.regions());
  const { data: schools } = useQuery({
    ...schoolQueries.district(Number(district)),
    enabled: Boolean(district),
  });
  const districtName = regions
    ?.find((item) => String(item.code) === region)
    ?.districts.find((item) => String(item.code) === district)?.name;
  const listed = schoolId !== OTHER_SCHOOL && schools?.find((school) => school.id === schoolId);
  const number = listed ? listed.number : Number(schoolNumber) || undefined;
  const school = number ? t("schoolNumbered", { number }) : listed ? listed.name : "";
  return [school, districtName && getLocalized(districtName, locale)].filter(Boolean).join(", ");
}
