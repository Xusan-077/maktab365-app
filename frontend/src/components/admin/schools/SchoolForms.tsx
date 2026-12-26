"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { DistrictSelect } from "@/components/schools/DistrictSelect";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { useToast } from "@/hooks/useToast";
import { adminSchoolQueries, adminSchoolsApi } from "@/lib/admin/schools";
import { useAdminErrorText } from "../useAdminErrorText";

/** Tanlangan tumanga bitta maktab qo'shish yoki ro'yxatni matndan import qilish. */
export function SchoolForms() {
  const t = useTranslations("admin.schools");
  const { toast } = useToast();
  const errorText = useAdminErrorText();
  const queryClient = useQueryClient();
  const [region, setRegion] = useState("");
  const [district, setDistrict] = useState("");
  const [number, setNumber] = useState("");
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const saved = () => queryClient.invalidateQueries({ queryKey: adminSchoolQueries.root });
  const failed = (error: unknown) => toast({ variant: "error", title: errorText(error) });

  const add = useMutation({
    mutationFn: () =>
      adminSchoolsApi.create({ district: Number(district), number: Number(number), name }),
    onSuccess: async () => {
      await saved();
      setNumber("");
      setName("");
      toast({ variant: "success", title: t("saved") });
    },
    onError: failed,
  });
  const load = useMutation({
    mutationFn: (dryRun: boolean) =>
      adminSchoolsApi.importText({
        text,
        district: district ? Number(district) : undefined,
        dry_run: dryRun,
      }),
    onSuccess: async (result, dryRun) => {
      if (result.errors.length || dryRun) return;
      await saved();
      setText("");
    },
    onError: failed,
  });
  const result = load.data;

  return (
    <div className="flex flex-col gap-5">
      <DistrictSelect
        region={region}
        district={district}
        onChange={(nextRegion, nextDistrict) => {
          setRegion(nextRegion);
          setDistrict(nextDistrict);
        }}
      />
      <form
        className="grid items-end gap-3 sm:grid-cols-[8rem_1fr_auto]"
        onSubmit={(event) => {
          event.preventDefault();
          add.mutate();
        }}
      >
        <Input
          label={t("number")}
          inputMode="numeric"
          maxLength={4}
          value={number}
          onChange={(event) => setNumber(event.target.value.replace(/\D/g, ""))}
        />
        <Input
          label={t("name")}
          maxLength={200}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <Button type="submit" loading={add.isPending} disabled={!district || !Number(number)}>
          {t("add")}
        </Button>
      </form>
      <div className="border-border flex flex-col gap-3 border-t pt-5">
        <Textarea
          label={t("importLabel")}
          hint={t(district ? "importHintDistrict" : "importHint")}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            load.reset();
          }}
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            disabled={!text.trim() || load.isPending}
            onClick={() => load.mutate(true)}
          >
            {t("check")}
          </Button>
          <Button disabled={!text.trim() || load.isPending} onClick={() => load.mutate(false)}>
            {t("import")}
          </Button>
        </div>
        <div aria-live="polite" className="text-sm">
          {result &&
            (result.errors.length ? (
              <ul className="text-danger">
                {result.errors.slice(0, 10).map((error) => (
                  <li key={`${error.line}-${error.code}`}>
                    {t("line", { line: error.line })}:{" "}
                    {t(`errors.${error.code}` as "errors.number_invalid")}
                  </li>
                ))}
              </ul>
            ) : (
              <p>{t("result", { created: result.created, updated: result.updated })}</p>
            ))}
        </div>
      </div>
    </div>
  );
}
