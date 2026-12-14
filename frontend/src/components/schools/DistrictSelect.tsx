"use client";

import type { Ref } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { Select } from "@/components/ui/Select";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { schoolQueries } from "@/lib/schools/api";

interface DistrictSelectProps {
  region: string;
  district: string;
  /** Viloyat o'zgarsa tuman bo'shaydi. */
  onChange: (region: string, district: string) => void;
  error?: string;
  districtRef?: Ref<HTMLButtonElement>;
}

/** Viloyat/shahar → tuman tanlovi. */
export function DistrictSelect(props: DistrictSelectProps) {
  const { region, district, onChange, error, districtRef } = props;
  const t = useTranslations("onboarding");
  const locale = useLocale() as Locale;
  const { data: regions, isError } = useQuery(schoolQueries.regions());
  const options = (items: { code: number; name: { uz: string; ru?: string } }[] = []) =>
    items.map((item) => ({ value: String(item.code), label: getLocalized(item.name, locale) }));
  const districts = regions?.find((item) => String(item.code) === region)?.districts;

  return (
    <>
      {isError && (
        <p role="alert" className="text-danger text-sm">
          {t("regionsFailed")}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label={t("regionLabel")}
          placeholder={t("choose")}
          options={options(regions)}
          value={region}
          onChange={(value) => onChange(value, "")}
          error={region ? undefined : error}
        />
        <Select
          ref={districtRef}
          label={t("districtLabel")}
          placeholder={t("choose")}
          disabled={!region}
          options={options(districts)}
          value={district}
          onChange={(value) => onChange(region, value)}
          error={region ? error : undefined}
        />
      </div>
    </>
  );
}
