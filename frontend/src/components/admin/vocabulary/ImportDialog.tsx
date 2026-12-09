"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Download, Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/hooks/useToast";
import { ADMIN_ROOT_KEY } from "@/lib/admin/queries";
import { fieldErrorCode } from "@/lib/admin/errors";
import { getVocabularyAdminApi, type ImportResult } from "@/lib/word-game/admin-api";
import { WORD_LANGUAGES, type WordLanguage } from "@/lib/word-game/logic";
import { useAdminErrorText } from "../useAdminErrorText";

const FILE_ERRORS = [
  "invalid_file",
  "file_too_large",
  "missing_columns",
  "empty",
  "too_many_rows",
] as const;
const ROW_ERRORS = [
  "word_required",
  "word_invalid",
  "translation_required",
  "level_invalid",
  "too_long",
  "language_mismatch",
] as const;

function Report({ result }: { result: ImportResult }) {
  const t = useTranslations("admin.vocabulary.import");
  const stats = [
    { label: t("new"), value: result.new, tone: "text-success" },
    { label: t("duplicate"), value: result.duplicate, tone: "text-foreground" },
    { label: t("invalid"), value: result.invalid, tone: "text-danger" },
  ];
  return (
    <div className="flex flex-col gap-3" data-testid="import-report">
      <dl className="grid grid-cols-3 gap-2 text-center">
        {stats.map((stat) => (
          <div key={stat.label} className="bg-subtle rounded-lg px-2 py-2">
            <dt className="text-muted text-xs">{stat.label}</dt>
            <dd className={`text-xl font-bold tabular-nums ${stat.tone}`}>{stat.value}</dd>
          </div>
        ))}
      </dl>
      {result.duplicate_words.length > 0 && (
        <p className="text-muted text-sm">
          {t("duplicateWords", { words: result.duplicate_words.slice(0, 20).join(", ") })}
        </p>
      )}
      {result.row_errors.length > 0 && (
        <ul className="border-border max-h-40 overflow-y-auto rounded-lg border p-2 text-sm">
          {result.row_errors.map((row) => (
            <li key={row.line}>
              <b>{t("line", { line: row.line })}</b> {row.word && `«${row.word}» — `}
              {row.errors
                .map((code) => {
                  const known = ROW_ERRORS.find((item) => item === code);
                  return known ? t(`rowErrors.${known}`) : code;
                })
                .join(", ")}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** CSV/Excel import: til → fayl → oldindan ko'rish (yangi/dublikat/xato) → tasdiqlash. */
export function ImportDialog({
  defaultLanguage,
  onClose,
}: {
  defaultLanguage: WordLanguage;
  onClose: () => void;
}) {
  const t = useTranslations("admin.vocabulary.import");
  const tw = useTranslations("wordGame");
  const tc = useTranslations("admin.common");
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const errorText = useAdminErrorText();
  const [language, setLanguage] = useState<WordLanguage>(defaultLanguage);
  const [file, setFile] = useState<File | null>(null);
  const [onDuplicate, setOnDuplicate] = useState<"skip" | "update">("skip");

  const preview = useMutation({
    mutationFn: (input: { file: File; language: WordLanguage }) =>
      getVocabularyAdminApi().importFile({ ...input, onDuplicate: "skip", dryRun: true }),
  });
  const confirm = useMutation({
    mutationFn: () =>
      getVocabularyAdminApi().importFile({
        file: file!,
        language,
        onDuplicate,
        dryRun: false,
      }),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ADMIN_ROOT_KEY });
      toast({
        variant: "success",
        title: t("done", { created: result.created, updated: result.updated }),
      });
      onClose();
    },
  });

  const choose = (next: File | null, nextLanguage = language) => {
    setFile(next);
    setLanguage(nextLanguage);
    confirm.reset();
    preview.reset();
    if (next) preview.mutate({ file: next, language: nextLanguage });
  };

  const error = preview.error ?? confirm.error;
  const fileCode = FILE_ERRORS.find((code) => code === fieldErrorCode(error, "file"));
  const result = preview.data;
  const count = result ? result.new + (onDuplicate === "update" ? result.duplicate : 0) : 0;

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={t("title")}
      description={t("description")}
    >
      <Select
        label={t("language")}
        value={language}
        searchable={false}
        options={WORD_LANGUAGES.map((value) => ({ value, label: tw(`languages.${value}`) }))}
        onChange={(value) => choose(file, value as WordLanguage)}
      />
      <div className="flex flex-wrap items-center gap-2">
        <label className="border-border bg-surface hover:bg-subtle focus-within:ring-ring inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg border px-4 text-sm font-medium focus-within:ring-2 sm:h-10">
          <Upload className="size-4" aria-hidden />
          {t("choose")}
          <input
            type="file"
            accept=".csv,.xlsx,text/csv"
            className="sr-only"
            data-testid="import-file"
            onChange={(event) => {
              choose(event.target.files?.[0] ?? null);
              event.target.value = "";
            }}
          />
        </label>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => void getVocabularyAdminApi().download("sample")}
        >
          <Download className="size-4" aria-hidden />
          {t("sample")}
        </Button>
      </div>
      {file && <p className="text-muted truncate text-sm">{file.name}</p>}
      {preview.isPending && <p role="status">{t("checking")}</p>}
      {error && (
        <p role="alert" className="text-danger text-sm">
          {fileCode ? t(`fileErrors.${fileCode}`) : errorText(error)}
        </p>
      )}
      {result && <Report result={result} />}
      {result && result.duplicate > 0 && (
        <fieldset className="flex flex-col gap-1 text-sm">
          <legend className="mb-1 font-medium">{t("onDuplicate")}</legend>
          {(["skip", "update"] as const).map((value) => (
            <label key={value} className="flex min-h-9 cursor-pointer items-center gap-2">
              <input
                type="radio"
                name="on-duplicate"
                className="accent-primary-600 size-4"
                checked={onDuplicate === value}
                onChange={() => setOnDuplicate(value)}
              />
              {t(value)}
            </label>
          ))}
        </fieldset>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          {tc("cancel")}
        </Button>
        <Button
          disabled={!result || count === 0}
          loading={confirm.isPending}
          onClick={() => confirm.mutate()}
          data-testid="import-confirm"
        >
          {t("confirm", { count })}
        </Button>
      </div>
    </Dialog>
  );
}
