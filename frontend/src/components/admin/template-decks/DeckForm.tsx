"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { yupResolver } from "@hookform/resolvers/yup";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { Eye, Upload, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Controller, useForm, useWatch, type Resolver } from "react-hook-form";
import type { PickedChapter } from "@/components/admin/games/ChapterPicker";
import { Button } from "@/components/ui/Button";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { useToast } from "@/hooks/useToast";
import { uploadPdf, xhrSender } from "@/lib/admin/pdf-upload";
import { ApiError } from "@/lib/api/types";
import { BFF_PREFIX } from "@/lib/auth/config";
import { renderCover } from "@/lib/pdf/thumbnail";
import {
  analyzeDraft,
  deckErrorsFrom,
  draftTextFrom,
  type DraftAnalysis,
} from "@/lib/template-decks/draft";
import { getTemplateDecksAdminApi } from "@/lib/template-decks/admin-api";
import { deckMode, designLimits } from "@/lib/template-decks/design";
import { deckKeys, deckQueries } from "@/lib/template-decks/queries";
import { presentationKeys } from "@/lib/presentations/queries";
import sampleDeck from "@/lib/template-decks/sample.json";
import type { DeckAdmin, DeckPreview } from "@/lib/template-decks/types";
import { deckFormSchema, type DeckFormValues } from "@/lib/validation/template-deck";
import { useAdminErrorText } from "../useAdminErrorText";
import { CurrentDeckCard } from "./CurrentDeckCard";
import { DeckChapterField, pickedFromDeck } from "./DeckChapterField";
import { DeckErrorList } from "./DeckErrorList";
import { DraftPreview } from "./DraftPreview";
import { SlideTypesPanel } from "./SlideTypesPanel";

const MAX_PDF_BYTES = 200 * 1024 * 1024;
const pdfProxyUrl = (id: string) => `${BFF_PREFIX}/api/v1/admin/presentations/${id}/pdf/upload`;
const isAbort = (error: unknown) => error instanceof DOMException && error.name === "AbortError";
const SAMPLE_TEXT = JSON.stringify(sampleDeck, null, 2);

const parseOrNull = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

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

const initialValues = (source: DeckSourceKind, editing: DeckAdmin | null): DeckFormValues => ({
  source,
  templateId: editing?.pptx_template ?? "",
});

const isTaken = (error: unknown) =>
  error instanceof ApiError && error.code === "presentation_exists";

/**
 * Taqdimot formasi (modal ichida): darslik mavzusi (sinf → darslik → mundarija bo'limi) + JSON
 * (PPTX shablon, fayl/matn, tekshirish) yoki PDF (fayl, yuklash jarayoni). Tur oldingi qadamda
 * tanlanadi. Fan, sinf va mavzu nomi tanlangan bo'limdan olinadi; taqdimot o'quvchiga shu mavzuda
 * ko'rinadi. JSON shablonga serverda joylanadi va PDF'ga aylantiriladi — natija saqlangach ko'rinadi.
 */
export function DeckForm({ source, editing, onSaved, onCancel, onDirtyChange }: DeckFormProps) {
  const t = useTranslations("templateDecks.admin.add");
  const tf = useTranslations("templateDecks.admin.add.form");
  const ta = useTranslations("templateDecks.admin.add.actions");
  const tr = useTranslations("templateDecks.admin.add.result");
  const tch = useTranslations("templateDecks.admin.add.chapter");
  const tc = useTranslations("templateDecks.admin.current");
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const errorText = useAdminErrorText();
  const pptxTemplates = useQuery(deckQueries.pptxTemplates());
  const tk = useTranslations("templateDecks.admin.templates.pptx");
  const tp = useTranslations("templateDecks.admin.draftPreview");

  const {
    control,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<DeckFormValues>({
    resolver: yupResolver(deckFormSchema) as unknown as Resolver<DeckFormValues>,
    defaultValues: initialValues(source, editing),
  });
  const templateId = useWatch({ control, name: "templateId" });

  const [text, setText] = useState(() =>
    editing && source === "json"
      ? draftTextFrom({ ...editing, slides: editing.deck_slides ?? [] })
      : "",
  );
  const [fileName, setFileName] = useState("");
  const [pdf, setPdf] = useState<File | null>(null);
  const [pdfProblem, setPdfProblem] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [serverErrors, setServerErrors] = useState<Record<string, string[]> | null>(null);
  const abort = useRef<AbortController | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const pdfInput = useRef<HTMLInputElement>(null);
  const createdPdf = useRef<DeckAdmin | null>(null);
  useEffect(() => () => abort.current?.abort(), []);

  const [chapter, setChapter] = useState<PickedChapter | null>(() => pickedFromDeck(editing));
  const [chapterError, setChapterError] = useState<string | null>(null);
  const [initialChapterId] = useState(chapter?.id ?? null);

  const [initialText] = useState(text);
  // Tahrirlashda PPTX slaydlari (JSON) PDF fayli kabi «Almashtirish» bilan ochiladi; yopiq bo'lsa
  // faqat mavzu va shablon saqlanadi (slaydlar o'zgarmaydi).
  const [replacing, setReplacing] = useState(!editing);
  const jsonActive = source === "json" && replacing;
  const dirty =
    isDirty || text !== initialText || pdf !== null || (chapter?.id ?? null) !== initialChapterId;
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange]);

  // Qoidalar shablon turiga bog'liq: yangi tizim shablonida type'lar faqat serverda tekshiriladi.
  const template = pptxTemplates.data?.find((item) => item.id === templateId);
  const raw = useMemo(() => parseOrNull(text), [text]);
  const mode = deckMode(template, raw);
  const analysis: DraftAnalysis = useMemo(() => analyzeDraft(text, mode), [text, mode]);
  const showTypes = source === "json" && (!template || template.kind === "design");
  const slideTypes = useQuery({
    ...deckQueries.slideTypes(),
    enabled: showTypes || mode === "design",
  });
  const limits = useMemo(
    () => (mode === "design" && slideTypes.data ? designLimits(slideTypes.data) : undefined),
    [mode, slideTypes.data],
  );
  const [preview, setPreview] = useState<DeckPreview | null>(null);

  const templateOptions = (pptxTemplates.data ?? []).map((item) => ({
    value: item.id,
    label: `${item.name} · ${item.kind === "design" ? tk("kindDesign") : tk("kindLegacy")}`,
  }));

  const setText2 = (next: string) => {
    setText(next);
    setServerErrors(null);
    setPreview(null);
    check.reset();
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
      queryClient.invalidateQueries({ queryKey: presentationKeys.root }),
    ]);

  // Serverda tekshirish (zod bilan bir xil qoidalar; fan/shablon mosligi ham).
  const check = useMutation({
    mutationFn: () =>
      getTemplateDecksAdminApi().validate(JSON.parse(text), templateId || undefined),
    onSuccess: (result) => {
      if (result.valid) {
        setServerErrors(null);
        toast({ variant: "success", title: tr("valid", { count: result.slide_count ?? 0 }) });
      } else setServerErrors((result.errors ?? {}) as Record<string, string[]>);
    },
    onError: () => toast({ variant: "error", title: tr("serverFailed") }),
  });

  // Saqlamasdan ko'rish: server PPTX va PDF tayyorlaydi (fonda bo'lsa holati so'rab turiladi).
  const showPreview = useMutation({
    mutationFn: () =>
      getTemplateDecksAdminApi().createPreview({
        deck: JSON.parse(text),
        templateId,
        topic: chapter?.title ?? editing?.topic ?? "",
      }),
    onSuccess: (result) => {
      setServerErrors(null);
      setPreview(result);
    },
    onError: (error) => {
      const details = deckErrorsFrom(error);
      if (details) setServerErrors(details);
      else toast({ variant: "error", title: tp("startFailed"), description: errorText(error) });
    },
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
      // Fan, sinf va mavzu nomini server tanlangan bo'limning kitobidan oladi.
      const base = chapter ? { chapter_id: chapter.id } : {};
      if (values.source === "json") {
        const choice = { pptx_template: values.templateId };
        if (editing && !replacing) {
          // Slaydlar o'zgarmaydi: shablon almashsa — qayta tayyorlanadi.
          const changed = values.templateId !== editing.pptx_template ? choice : {};
          return api.update(editing.id, { ...base, ...changed });
        }
        const deck = JSON.parse(text) as Record<string, unknown>;
        return editing
          ? api.update(editing.id, { ...base, ...choice, deck })
          : api.create({ ...base, source: "json", ...choice, deck });
      }
      // Yuklash uzilsa qayta urinishda ikkinchi taqdimot yaratilmasin: yaratilgani eslab qolinadi.
      const existing = editing ?? createdPdf.current;
      const created = existing ?? (await api.create({ ...base, source: "pdf" }));
      if (!editing) createdPdf.current = created;
      if (existing && chapter && chapter.id !== existing.chapter?.id) {
        await api.update(existing.id, base);
      }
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
      if (isTaken(error)) {
        setChapterError(tch("taken"));
        return;
      }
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
    // Yangi taqdimot darslik mavzusiga bog'lanishi shart (eski bog'lanmaganlari tahrirlanadi).
    if (!chapter && !editing) {
      setChapterError(tch("required"));
      return;
    }
    if (jsonActive && analysis.status !== "ok") return;
    if (values.source === "pdf" && !pdf && !editing?.pdf_url) {
      setPdfProblem(tf("pdfRequired"));
      return;
    }
    save.mutate(values);
  });

  const jsonProblem =
    jsonActive &&
    (analysis.status === "empty"
      ? tf("jsonRequired")
      : analysis.status === "parse_error"
        ? tr("parse")
        : null);
  const clientErrors = analysis.status === "invalid" ? analysis : null;
  const busy = save.isPending || uploading;

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5" data-testid="deck-form">
        <DeckChapterField
          value={chapter}
          onChange={(next) => {
            setChapter(next);
            setChapterError(null);
          }}
          editingId={editing?.id ?? null}
          error={chapterError ?? undefined}
          disabled={busy}
        />

        {editing && <CurrentDeckCard deck={editing} />}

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
            {jsonActive ? (
              <>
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
                  {mode === "legacy" && (
                    <Button type="button" variant="ghost" onClick={() => setText2(SAMPLE_TEXT)}>
                      {tf("jsonSample")}
                    </Button>
                  )}
                  {fileName && (
                    <span className="text-muted text-sm">
                      {tf("jsonFileName", { name: fileName })}
                    </span>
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
                {showTypes && <SlideTypesPanel onInsert={setText2} />}
                {clientErrors && (
                  <DeckErrorList
                    errors={clientErrors.errors}
                    slides={clientErrors.slides}
                    limits={limits}
                    heading={tr("invalid", {
                      count: Object.values(clientErrors.errors).flat().length,
                    })}
                  />
                )}
                {serverErrors && (
                  <DeckErrorList
                    errors={serverErrors}
                    slides={analysis.status === "ok" ? analysis.slides : clientErrors?.slides}
                    limits={limits}
                    heading={tr("serverErrors", {
                      count: Object.values(serverErrors).flat().length,
                    })}
                  />
                )}
                {analysis.status === "ok" && !serverErrors && mode === "legacy" && (
                  <p className="text-success text-sm font-medium" role="status">
                    {tr("valid", { count: analysis.slides.length })}
                  </p>
                )}
                {analysis.status === "ok" &&
                  !serverErrors &&
                  mode === "design" &&
                  // Yangi type'lar faqat serverda tekshiriladi: «Tekshirish» yoki ko'rinish o'tgach — to'g'ri.
                  (check.data?.valid || preview ? (
                    <p className="text-success text-sm font-medium" role="status">
                      {tr("valid", { count: analysis.slides.length })}
                    </p>
                  ) : (
                    <p className="text-muted text-sm" role="status">
                      {tr("serverOnly", { count: analysis.slides.length })}
                    </p>
                  ))}
                {preview && (
                  <DraftPreview
                    key={preview.id}
                    initial={preview}
                    title={chapter?.title ?? editing?.topic ?? ""}
                  />
                )}
                {editing && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="gap-1.5 self-start"
                    onClick={() => {
                      setReplacing(false);
                      setText(initialText);
                      setServerErrors(null);
                    }}
                  >
                    <X className="size-4" aria-hidden="true" />
                    {tc("cancelReplace")}
                  </Button>
                )}
              </>
            ) : (
              <div className="flex flex-col gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  className="gap-2 self-start"
                  disabled={busy}
                  onClick={() => setReplacing(true)}
                  data-testid="json-replace"
                >
                  <Upload className="size-4" aria-hidden="true" />
                  {tc("replaceJson")}
                </Button>
                <p className="text-muted text-sm">{tc("keepJson")}</p>
              </div>
            )}
            {templateId && (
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
                {pdf ? pdf.name : editing?.pdf_url ? "" : tf("pdfNone")}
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
          {jsonActive && (
            <Button
              type="button"
              variant="secondary"
              disabled={analysis.status !== "ok" || busy}
              loading={check.isPending}
              onClick={() => check.mutate()}
            >
              {ta("check")}
            </Button>
          )}
          {jsonActive && (
            <Button
              type="button"
              variant="secondary"
              className="gap-2"
              disabled={analysis.status !== "ok" || !templateId || busy}
              loading={showPreview.isPending}
              onClick={() => showPreview.mutate()}
              data-testid="draft-preview-button"
            >
              <Eye className="size-4" aria-hidden="true" />
              {ta("preview")}
            </Button>
          )}
          <span className="flex-1" />
          <Button type="button" variant="ghost" onClick={onCancel} disabled={save.isPending}>
            {ta("cancel")}
          </Button>
          <Button type="submit" loading={busy} disabled={jsonActive && analysis.status !== "ok"}>
            {editing ? ta("saveChanges") : ta("save")}
          </Button>
        </div>
      </form>
    </div>
  );
}
