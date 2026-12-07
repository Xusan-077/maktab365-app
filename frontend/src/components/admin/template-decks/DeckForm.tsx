"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { yupResolver } from "@hookform/resolvers/yup";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { Upload } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Controller, useForm, useWatch, type Resolver } from "react-hook-form";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { useToast } from "@/hooks/useToast";
import { adminQueries } from "@/lib/admin/queries";
import { uploadPdf, xhrSender } from "@/lib/admin/pdf-upload";
import { BFF_PREFIX } from "@/lib/auth/config";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { renderCover } from "@/lib/pdf/thumbnail";
import {
  analyzeDraft,
  deckErrorsFrom,
  draftTextFrom,
  type DraftAnalysis,
} from "@/lib/template-decks/draft";
import { getTemplateDecksAdminApi } from "@/lib/template-decks/admin-api";
import { pptxIdOf, pptxValue } from "@/lib/template-decks/pptx";
import { deckKeys, deckQueries } from "@/lib/template-decks/queries";
import type { DeckAdmin } from "@/lib/template-decks/types";
import { deckFormSchema, type DeckFormValues } from "@/lib/validation/template-deck";
import { TEMPLATES, getTemplate, templateForSubject } from "@/presentation-templates/registry";
import type { LocalizedText } from "@/types/i18n";
import { useAdminErrorText } from "../useAdminErrorText";
import { DeckPlayer } from "@/components/template-decks/DeckPlayer";
import { DeckErrorList } from "./DeckErrorList";

const MAX_PDF_BYTES = 200 * 1024 * 1024;
const GRADES = Array.from({ length: 11 }, (_, index) => String(index + 1));
const pdfProxyUrl = (id: string) => `${BFF_PREFIX}/api/v1/admin/decks/${id}/pdf/upload`;
const isAbort = (error: unknown) => error instanceof DOMException && error.name === "AbortError";

export type DeckSourceKind = "json" | "pdf";

export interface DeckFormProps {
  /** Tanlangan tur (yangi taqdimot) yoki tahrirlanayotganniki. */
  source: DeckSourceKind;
  /** Tahrirlash; `null` — yangi taqdimot. */
  editing: DeckAdmin | null;
  /** Saqlangach (modal yopiladi, forma tozalanadi). */
  onSaved: () => void;
  onCancel: () => void;
  /** Kiritilgan narsa bormi — yopish/almashtirishdan oldin so'rash uchun. */
  onDirtyChange?: (dirty: boolean) => void;
}

const initialValues = (source: DeckSourceKind, editing: DeckAdmin | null): DeckFormValues =>
  editing
    ? {
        subject: editing.subject,
        grade: String(editing.grade),
        topic: editing.topic,
        source,
        templateId: editing.pptx_template ? pptxValue(editing.pptx_template) : editing.template_id,
      }
    : { subject: "", grade: "", topic: "", source, templateId: "" };

/**
 * Taqdimot formasi (modal ichida): fan, sinf, mavzu + JSON (shablon, fayl/matn, tekshirish,
 * ko'rib chiqish) yoki PDF (fayl, yuklash jarayoni). Tur oldingi qadamda tanlanadi.
 */
export function DeckForm({ source, editing, onSaved, onCancel, onDirtyChange }: DeckFormProps) {
  const t = useTranslations("templateDecks.admin.add");
  const tf = useTranslations("templateDecks.admin.add.form");
  const ta = useTranslations("templateDecks.admin.add.actions");
  const tr = useTranslations("templateDecks.admin.add.result");
  const locale = useLocale() as Locale;
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const errorText = useAdminErrorText();
  const subjects = useQuery(adminQueries.subjects());
  const pptxTemplates = useQuery(deckQueries.pptxTemplates());

  const {
    register,
    control,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors, isDirty },
  } = useForm<DeckFormValues>({
    resolver: yupResolver(deckFormSchema) as unknown as Resolver<DeckFormValues>,
    defaultValues: initialValues(source, editing),
  });
  const templateId = useWatch({ control, name: "templateId" });
  const topicValue = useWatch({ control, name: "topic" });

  const [text, setText] = useState(() =>
    editing && source === "json" ? draftTextFrom(editing) : "",
  );
  const [fileName, setFileName] = useState("");
  const [pdf, setPdf] = useState<File | null>(null);
  const [pdfProblem, setPdfProblem] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState(false);
  const [serverErrors, setServerErrors] = useState<Record<string, string[]> | null>(null);
  const abort = useRef<AbortController | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const pdfInput = useRef<HTMLInputElement>(null);
  const formTop = useRef<HTMLDivElement>(null);
  const createdPdf = useRef<DeckAdmin | null>(null);
  useEffect(() => () => abort.current?.abort(), []);

  const [initialText] = useState(text);
  const dirty = isDirty || text !== initialText || pdf !== null;
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange]);

  const analysis: DraftAnalysis = useMemo(() => analyzeDraft(text), [text]);
  // Kod shabloni (JSON renderer bilan ko'rib chiqiladi) yoki PPTX shablon (`pptx:<id>`).
  const template = getTemplate(templateId);
  const pptxId = pptxIdOf(templateId);
  const pptxTemplate = pptxTemplates.data?.find((item) => item.id === pptxId);
  // «Namunani qo'yish»: PPTX shablonda ham namuna JSON (fanning kod shabloni yoki birinchisi).
  const sampleTemplate =
    template ??
    (pptxTemplate ? (templateForSubject(pptxTemplate.subject) ?? TEMPLATES[0]) : undefined);

  const subjectOptions = (subjects.data ?? []).map((subject) => ({
    value: subject.slug,
    label: getLocalized(subject.title as LocalizedText, locale),
  }));
  const templateOptions = [
    ...TEMPLATES.map((item) => ({ value: item.id, label: getLocalized(item.name, locale) })),
    ...(pptxTemplates.data ?? []).map((item) => ({
      value: pptxValue(item.id),
      label: tf("pptxSuffix", { name: item.name }),
    })),
  ];

  const setText2 = (next: string) => {
    setText(next);
    setPreview(false);
    setServerErrors(null);
    // JSON'dagi fan/sinf/mavzu bo'sh maydonlarni to'ldiradi.
    const result = analyzeDraft(next);
    if (result.status === "ok" || result.status === "invalid") {
      const { meta } = result;
      const current = getValues();
      if (meta.subject && !current.subject) setValue("subject", meta.subject);
      if (meta.grade && !current.grade) setValue("grade", String(meta.grade));
      if (meta.topic && !current.topic) setValue("topic", meta.topic);
    }
  };

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      setFileName(file.name);
      setText2(await file.text());
    } catch {
      toast({ variant: "error", title: tf("jsonReadError") });
    }
  };

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: deckKeys.admin }),
      queryClient.invalidateQueries({ queryKey: deckKeys.root }),
    ]);

  // Serverda tekshirish (zod bilan bir xil qoidalar; fan/shablon mosligi ham).
  const check = useMutation({
    mutationFn: () => getTemplateDecksAdminApi().validate(JSON.parse(text)),
    onSuccess: (result) => {
      if (result.valid) {
        setServerErrors(null);
        toast({ variant: "success", title: tr("valid", { count: result.slide_count ?? 0 }) });
      } else setServerErrors((result.errors ?? {}) as Record<string, string[]>);
    },
    onError: () => toast({ variant: "error", title: tr("serverFailed") }),
  });

  const uploadFile = async (deck: DeckAdmin, file: File) => {
    const controller = new AbortController();
    abort.current = controller;
    setUploading(true);
    setProgress(0);
    try {
      const next = await uploadPdf<DeckAdmin>({
        api: getTemplateDecksAdminApi(),
        send: xhrSender,
        bookId: deck.id,
        file,
        proxyUrl: pdfProxyUrl(deck.id),
        onProgress: setProgress,
        signal: controller.signal,
      });
      // Katalog muqovasi: 1-sahifa brauzerda chiziladi (ixtiyoriy).
      await renderCover({ file })
        .then((cover) => getTemplateDecksAdminApi().uploadPageCover(next.id, cover))
        .catch((error) => console.warn("[decks] muqova chizilmadi", error));
      return next;
    } finally {
      abort.current = null;
      setUploading(false);
    }
  };

  const save = useMutation({
    mutationFn: async (values: DeckFormValues) => {
      const api = getTemplateDecksAdminApi();
      const base = {
        subject: values.subject,
        grade: Number(values.grade),
        topic: values.topic.trim(),
      };
      if (values.source === "json") {
        const raw = JSON.parse(text) as Record<string, unknown>;
        const deck = { ...raw, ...base };
        const pptxTemplateId = pptxIdOf(values.templateId);
        const choice = pptxTemplateId
          ? { pptx_template: pptxTemplateId }
          : { template_id: values.templateId as never };
        return editing
          ? api.update(editing.id, { ...base, ...choice, deck })
          : api.create({ ...base, source: "json", ...choice, deck });
      }
      // Yuklash uzilsa qayta urinishda ikkinchi taqdimot yaratilmasin: yaratilgani eslab qolinadi.
      const existing = editing ?? createdPdf.current;
      const created = existing ?? (await api.create({ ...base, source: "pdf" }));
      if (!editing) createdPdf.current = created;
      if (existing) await api.update(existing.id, base);
      return pdf ? uploadFile(created, pdf) : created;
    },
    onSuccess: async (deck) => {
      const queued = deck.render_status === "queued" || deck.render_status === "processing";
      toast({
        variant: "success",
        title: editing ? t("updated") : t("saved"),
        description: queued ? `${deck.topic} — ${t("renderQueued")}` : deck.topic,
      });
      await refresh();
      onSaved();
    },
    onError: (error) => {
      if (isAbort(error)) return;
      const details = deckErrorsFrom(error);
      if (details) setServerErrors(details);
      else toast({ variant: "error", title: t("saveFailed"), description: errorText(error) });
      void refresh();
    },
  });

  const choosePdf = (file: File | undefined) => {
    setPdfProblem(null);
    if (file && !file.name.toLowerCase().endsWith(".pdf")) setPdfProblem(tf("pdfRequired"));
    else if (file && file.size > MAX_PDF_BYTES) setPdfProblem(tf("pdfRequired"));
    else setPdf(file ?? null);
  };

  const onSubmit = handleSubmit((values) => {
    if (values.source === "json" && analysis.status !== "ok") return;
    if (values.source === "pdf" && !pdf && !editing?.pdf_url) {
      setPdfProblem(tf("pdfRequired"));
      return;
    }
    save.mutate(values);
  });

  const jsonProblem =
    source === "json" &&
    (analysis.status === "empty"
      ? tf("jsonRequired")
      : analysis.status === "parse_error"
        ? tr("parse")
        : null);
  const clientErrors = analysis.status === "invalid" ? analysis : null;
  const busy = save.isPending || uploading;
  const sample = sampleTemplate ? JSON.stringify(sampleTemplate.sample, null, 2) : "";

  return (
    <div ref={formTop} className="flex flex-col gap-6">
      {preview && template && analysis.status === "ok" && (
        <section aria-labelledby="deck-preview-title" className="flex flex-col gap-3">
          <div>
            <h3 id="deck-preview-title" className="font-bold">
              {t("preview.title")}
            </h3>
            <p className="text-muted text-sm">{t("preview.hint")}</p>
          </div>
          <DeckPlayer
            slides={analysis.slides}
            template={template}
            topic={topicValue}
            keyboard="focus"
          />
        </section>
      )}
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5" data-testid="deck-form">
        <div className="grid gap-4 sm:grid-cols-2">
          <Controller
            control={control}
            name="subject"
            render={({ field }) => (
              <Select
                label={tf("subject")}
                placeholder={tf("subjectPlaceholder")}
                options={subjectOptions}
                value={field.value}
                onChange={field.onChange}
                error={errors.subject?.message ? tf(errors.subject.message as never) : undefined}
              />
            )}
          />
          <Controller
            control={control}
            name="grade"
            render={({ field }) => (
              <Select
                label={tf("grade")}
                placeholder={tf("gradePlaceholder")}
                options={GRADES.map((grade) => ({ value: grade, label: grade }))}
                value={field.value}
                onChange={field.onChange}
                searchable={false}
                error={errors.grade?.message ? tf(errors.grade.message as never) : undefined}
              />
            )}
          />
        </div>
        <Input
          label={tf("topic")}
          placeholder={tf("topicPlaceholder")}
          {...register("topic")}
          error={errors.topic?.message ? tf(errors.topic.message as never) : undefined}
        />

        {source === "json" ? (
          <div className="flex flex-col gap-4">
            <Controller
              control={control}
              name="templateId"
              render={({ field }) => (
                <Select
                  label={tf("template")}
                  placeholder={tf("templatePlaceholder")}
                  hint={tf("templateHint")}
                  options={templateOptions}
                  value={field.value}
                  onChange={field.onChange}
                  searchable={false}
                  error={
                    errors.templateId?.message ? tf(errors.templateId.message as never) : undefined
                  }
                />
              )}
            />
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInput}
                type="file"
                accept="application/json,.json"
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                data-testid="json-file"
                onChange={(event) => {
                  void readFile(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
              <Button
                type="button"
                variant="secondary"
                className="gap-2"
                onClick={() => fileInput.current?.click()}
              >
                <Upload className="size-4" aria-hidden="true" />
                {tf("jsonFile")}
              </Button>
              {sampleTemplate && (
                <Button type="button" variant="ghost" onClick={() => setText2(sample)}>
                  {tf("jsonSample")}
                </Button>
              )}
              {fileName && (
                <span className="text-muted text-sm">{tf("jsonFileName", { name: fileName })}</span>
              )}
            </div>
            <Textarea
              label={tf("json")}
              hint={tf("jsonHint")}
              rows={12}
              spellCheck={false}
              placeholder={tf("jsonPaste")}
              className="font-mono text-xs"
              value={text}
              onChange={(event) => setText2(event.target.value)}
              data-testid="json-text"
              error={jsonProblem && text.trim() ? jsonProblem : undefined}
            />
            {clientErrors && (
              <DeckErrorList
                errors={clientErrors.errors}
                slides={clientErrors.slides}
                heading={tr("invalid", { count: Object.values(clientErrors.errors).flat().length })}
              />
            )}
            {serverErrors && (
              <DeckErrorList
                errors={serverErrors}
                slides={analysis.status === "ok" ? analysis.slides : clientErrors?.slides}
                heading={tr("serverErrors", { count: Object.values(serverErrors).flat().length })}
              />
            )}
            {analysis.status === "ok" && !serverErrors && (
              <p className="text-success text-sm font-medium" role="status">
                {tr("valid", { count: analysis.slides.length })}
              </p>
            )}
            {pptxId && (
              <p className="text-muted text-sm" data-testid="pptx-preview-hint">
                {tf("previewPptx")}
              </p>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <input
              ref={pdfInput}
              type="file"
              accept="application/pdf,.pdf"
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              data-testid="pdf-file"
              onChange={(event) => {
                choosePdf(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                variant="secondary"
                className="gap-2"
                disabled={busy}
                onClick={() => pdfInput.current?.click()}
              >
                <Upload className="size-4" aria-hidden="true" />
                {pdf || editing?.pdf_url ? tf("pdfReplace") : tf("pdfChoose")}
              </Button>
              <span className="text-muted text-sm">
                {pdf
                  ? pdf.name
                  : editing?.pdf_url
                    ? tf("pdfCurrent", { count: editing.slide_count })
                    : tf("pdfNone")}
              </span>
            </div>
            <p className="text-muted text-sm">{tf("pdfHint")}</p>
            {pdfProblem && (
              <p role="alert" className="text-danger text-sm">
                {pdfProblem}
              </p>
            )}
            {uploading && <ProgressBar value={progress * 100} label={ta("uploading")} showValue />}
          </div>
        )}

        <div className="bg-surface border-border sticky -bottom-5 -mx-5 -mb-5 flex flex-wrap items-center gap-2 border-t px-5 py-3">
          {source === "json" && (
            <>
              <Button
                type="button"
                variant="secondary"
                disabled={analysis.status !== "ok" || busy}
                loading={check.isPending}
                onClick={() => check.mutate()}
              >
                {ta("check")}
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={analysis.status !== "ok" || !template}
                onClick={() => {
                  setPreview((open) => !open);
                  // Ko'rib chiqish modal tepasida: unga qaytamiz.
                  formTop.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                }}
              >
                {preview ? ta("hidePreview") : ta("preview")}
              </Button>
            </>
          )}
          <span className="flex-1" />
          <Button type="button" variant="ghost" onClick={onCancel} disabled={save.isPending}>
            {ta("cancel")}
          </Button>
          <Button
            type="submit"
            loading={busy}
            disabled={source === "json" && analysis.status !== "ok"}
          >
            {editing ? ta("saveChanges") : ta("save")}
          </Button>
        </div>
      </form>
    </div>
  );
}
