"use client";

import { useQuery } from "@tanstack/react-query";
import { Controller, useWatch, type UseFormReturn } from "react-hook-form";
import { useTranslations } from "next-intl";
import { DistrictSelect } from "@/components/schools/DistrictSelect";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { schoolQueries } from "@/lib/schools/api";
import { OTHER_SCHOOL, type ProfileFormValues } from "@/lib/validation/profile";

/** Viloyat/shahar → tuman → maktab. Maktab ro'yxatda bo'lmasa raqami yoziladi. */
export function SchoolFields({ form }: { form: UseFormReturn<ProfileFormValues> }) {
  const t = useTranslations("onboarding");
  const { control, register, setValue, formState } = form;
  const [region, district, schoolId] = useWatch({
    control,
    name: ["region", "district", "schoolId"],
  });
  const { data: schools } = useQuery({
    ...schoolQueries.district(Number(district)),
    enabled: Boolean(district),
  });
  const { errors } = formState;
  const error = (message?: string) =>
    message ? t(`errors.${message}` as "errors.nameRequired") : undefined;
  const listed = Boolean(schools?.length);
  const typing = Boolean(district) && (!listed || schoolId === OTHER_SCHOOL);

  const resetSchool = () => {
    setValue("schoolId", "");
    setValue("schoolNumber", "");
  };

  return (
    <>
      <Controller
        control={control}
        name="district"
        render={({ field }) => (
          <DistrictSelect
            districtRef={field.ref}
            region={region ?? ""}
            district={field.value ?? ""}
            onChange={(nextRegion, nextDistrict) => {
              setValue("region", nextRegion);
              field.onChange(nextDistrict);
              resetSchool();
            }}
            error={error(errors.district?.message)}
          />
        )}
      />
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
