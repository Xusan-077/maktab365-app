"use client";

import { useRef, useState } from "react";
import { yupResolver } from "@hookform/resolvers/yup";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Upload } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Controller, useForm, type Resolver } from "react-hook-form";
import * as yup from "yup";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/hooks/useToast";
import { adminQueries } from "@/lib/admin/queries";
import { ApiError } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { getTemplateDecksAdminApi } from "@/lib/template-decks/admin-api";
import { templateErrorMessage } from "@/lib/template-decks/pptx";
import { customizedTypes } from "@/lib/presentations/slide-renderer/layout";
import { deckKeys, deckQueries } from "@/lib/template-decks/queries";
import type { LocalizedText } from "@/types/i18n";
import { useAdminErrorText } from "../useAdminErrorText";

const MAX_BYTES = 50 * 1024 * 1024;

const schema = yup.object({
  name: yup.string().trim().required("required").max(120, "required"),
  subject: yup.string().required("required"),
});
type Values = yup.InferType<typeof schema>;

const fieldErrors = (error: unknown, field: string): string[] => {
  if (!(error instanceof ApiError) || !error.details) return [];
  const value = (error.details as Record<string, unknown>)[field];
  return Array.isArray(value) ? value.map(String) : [];
};

/** «PPTX shablon yuklash»: nomi, fan va fayl; server tekshiruvi xatolari ro'yxat bo'lib chiqadi. */
export function PptxTemplateDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("templateDecks.admin.templates.pptx");
  const locale = useLocale() as Locale;
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const errorText = useAdminErrorText();
  const subjects = useQuery(adminQueries.subjects());
  const templates = useQuery(deckQueries.pptxTemplates());
  // "" — asosiy shablon (bo'lsa); `none` — standart maket; aks holda tanlangan shablon.
  const [layoutFrom, setLayoutFrom] = useState("");
  const sources = (templates.data ?? []).filter(
    (item) => customizedTypes(item.slide_layouts).length > 0,
  );
  const base = sources.find((item) => item.is_base_layout);
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [fileProblem, setFileProblem] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<Values>({
    resolver: yupResolver(schema) as unknown as Resolver<Values>,
    defaultValues: { name: "", subject: "" },
  });

  const upload = useMutation({
    mutationFn: (values: Values) =>
      getTemplateDecksAdminApi().uploadTemplate({
        ...values,
        file: file as File,
        layoutFrom: layoutFrom || undefined,
      }),
    onSuccess: async (template) => {
      toast({
        variant: "success",
        title: t("dialog.uploaded"),
        description:
          template.layout_fill === "pending"
            ? `${template.name} — ${t("autofill.pending")}`
            : template.name,
      });
      await queryClient.invalidateQueries({ queryKey: deckKeys.pptxTemplates });
      close();
    },
  });

  function close() {
    reset();
    setFile(null);
    setFileProblem(null);
    setLayoutFrom("");
    upload.reset();
    onOpenChange(false);
  }

  const choose = (next: File | undefined) => {
    setFileProblem(null);
    upload.reset();
    if (!next) return;
    if (!next.name.toLowerCase().endsWith(".pptx")) setFileProblem(t("dialog.fileRequired"));
    else if (next.size > MAX_BYTES) setFileProblem(t("errors.file_too_large"));
    else setFile(next);
  };

  const onSubmit = handleSubmit((values) => {
    if (!file) {
      setFileProblem(t("dialog.fileRequired"));
      return;
    }
    upload.mutate(values);
  });

  const problems = fieldErrors(upload.error, "file").map((code) => {
    const message = templateErrorMessage(code);
    return t(`errors.${message.key}`, message.values);
  });
  const subjectProblem = fieldErrors(upload.error, "subject").length > 0;
  const otherError = upload.isError && problems.length === 0 && !subjectProblem;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : close())}
      title={t("dialog.title")}
      className="sm:max-w-xl"
    >
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4" data-testid="pptx-form">
        <Input
          label={t("dialog.name")}
          placeholder={t("dialog.namePlaceholder")}
          {...register("name")}
          error={errors.name ? t("dialog.required") : undefined}
        />
        <Controller
          control={control}
          name="subject"
          render={({ field }) => (
            <Select
              label={t("dialog.subject")}
              placeholder={t("dialog.subjectPlaceholder")}
              options={(subjects.data ?? []).map((subject) => ({
                value: subject.slug,
                label: getLocalized(subject.title as LocalizedText, locale),
              }))}
              value={field.value}
              onChange={field.onChange}
              error={errors.subject || subjectProblem ? t("dialog.required") : undefined}
            />
          )}
        />
        {sources.length > 0 && (
          <Select
            label={t("dialog.layoutFrom")}
            placeholder={t("dialog.layoutFromNone")}
            options={[
              {
                value: "",
                label: base
                  ? t("dialog.layoutFromBase", { name: base.name })
                  : t("dialog.layoutFromNone"),
              },
              ...(base ? [{ value: "none", label: t("dialog.layoutFromNone") }] : []),
              ...sources
                .filter((item) => !item.is_base_layout)
                .map((item) => ({
                  value: item.id,
                  label: `${item.name} — ${t("dialog.layoutFromCount", { count: customizedTypes(item.slide_layouts).length })}`,
                })),
            ]}
            value={layoutFrom}
            onChange={setLayoutFrom}
            searchable={false}
            data-testid="pptx-layout-from"
          />
        )}
        {sources.length > 0 && (
          <p className="text-muted -mt-2 text-xs">{t("dialog.layoutFromHint")}</p>
        )}
        <div className="flex flex-col gap-2">
          <span className="text-sm font-semibold">{t("dialog.file")}</span>
          <input
            ref={input}
            type="file"
            accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            data-testid="pptx-file"
            onChange={(event) => {
              choose(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="secondary"
              className="gap-2"
              onClick={() => input.current?.click()}
            >
              <Upload className="size-4" aria-hidden="true" />
              {file ? t("dialog.replace") : t("dialog.choose")}
            </Button>
            <span className="text-muted min-w-0 text-sm [overflow-wrap:anywhere]">
              {file?.name ?? t("dialog.none")}
            </span>
          </div>
          <p className="text-muted text-sm">{t("dialog.fileHint")}</p>
          {fileProblem && (
            <p role="alert" className="text-danger text-sm">
              {fileProblem}
            </p>
          )}
        </div>

        {problems.length > 0 && (
          <div
            role="alert"
            className="border-danger/40 bg-danger-soft text-danger-soft-foreground rounded-lg border p-3 text-sm"
            data-testid="pptx-errors"
          >
            <p className="font-semibold">{t("dialog.errorsTitle", { count: problems.length })}</p>
            <ul className="mt-1 list-disc pl-5">
              {problems.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          </div>
        )}
        {otherError && (
          <p role="alert" className="text-danger text-sm">
            {errorText(upload.error)}
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" onClick={close}>
            {t("dialog.cancel")}
          </Button>
          <Button type="submit" loading={upload.isPending}>
            {t("dialog.submit")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
