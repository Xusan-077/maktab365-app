"use client";

import { useQuery } from "@tanstack/react-query";
import { Controller, useWatch, type UseFormReturn } from "react-hook-form";
import { useLocale, useTranslations } from "next-intl";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { schoolQueries } from "@/lib/schools/api";
import { OTHER_SCHOOL, type ProfileFormValues } from "@/lib/validation/profile";

/** Viloyat/shahar → tuman → maktab. Maktab ro'yxatda bo'lmasa raqami yoziladi. */
export function SchoolFields({ form }: { form: UseFormReturn<ProfileFormValues> }) {
  const t = useTranslations("onboarding");
  const locale = useLocale() as Locale;
  const { control, register, setValue, formState } = form;
  const [region, district, schoolId] = useWatch({
    control,
    name: ["region", "district", "schoolId"],
  });
  const { data: regions, isError } = useQuery(schoolQueries.regions());
  const { data: schools } = useQuery({
    ...schoolQueries.district(Number(district)),
    enabled: Boolean(district),
  });
  const { errors } = formState;
  const error = (message?: string) =>
    message ? t(`errors.${message}` as "errors.nameRequired") : undefined;

  const options = (items: { code: number; name: { uz: string; ru?: string } }[] = []) =>
    items.map((item) => ({ value: String(item.code), label: getLocalized(item.name, locale) }));
  const districts = regions?.find((item) => String(item.code) === region)?.districts;
  const listed = Boolean(schools?.length);
  const typing = Boolean(district) && (!listed || schoolId === OTHER_SCHOOL);

  const resetSchool = () => {
    setValue("schoolId", "");
    setValue("schoolNumber", "");
  };

  return (
    <>
      {isError && (
        <p role="alert" className="text-danger text-sm">
          {t("regionsFailed")}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Controller
          control={control}
          name="region"
          render={({ field }) => (
            <Select
              ref={field.ref}
              name={field.name}
              label={t("regionLabel")}
              placeholder={t("choose")}
              options={options(regions)}
              value={field.value ?? ""}
              onChange={(value) => {
                field.onChange(value);
                setValue("district", "");
                resetSchool();
              }}
              error={region ? undefined : error(errors.district?.message)}
            />
          )}
        />
        <Controller
          control={control}
          name="district"
          render={({ field }) => (
            <Select
              ref={field.ref}
              name={field.name}
              label={t("districtLabel")}
              placeholder={t("choose")}
              disabled={!region}
              options={options(districts)}
              value={field.value ?? ""}
              onChange={(value) => {
                field.onChange(value);
                resetSchool();
              }}
              error={region ? error(errors.district?.message) : undefined}
            />
          )}
        />
      </div>
      {listed && (
        <Controller
          control={control}
          name="schoolId"
          render={({ field }) => (
            <Select
              ref={field.ref}
              name={field.name}
              label={t("schoolLabel")}
              placeholder={t("choose")}
              options={[
                ...schools!.map((school) => ({
                  value: school.id,
                  label: [t("schoolNumbered", { number: school.number }), school.name]
                    .filter(Boolean)
                    .join(" · "),
                })),
                { value: OTHER_SCHOOL, label: t("schoolOther") },
              ]}
              value={field.value ?? ""}
              onChange={field.onChange}
              error={typing ? undefined : error(errors.schoolNumber?.message)}
            />
          )}
        />
      )}
      {typing && (
        <Input
          label={t("schoolNumberLabel")}
          hint={t("schoolNumberHint")}
          inputMode="numeric"
          maxLength={4}
          error={error(errors.schoolNumber?.message)}
          {...register("schoolNumber")}
        />
      )}
    </>
  );
}
