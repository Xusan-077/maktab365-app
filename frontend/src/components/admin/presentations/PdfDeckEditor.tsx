"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CheckCircle2,
  Circle,
  Download,
  Loader2,
  ExternalLink,
  Eye,
  FileText,
  ImageIcon,
  RefreshCw,
  Rocket,
  RotateCcw,
  Save,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useAdminIdentity } from "@/components/admin/AdminRoleProvider";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonVariants } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/hooks/useToast";
import { canDelete, canUnpublish } from "@/lib/admin/permissions";
import { safeAdminReturn } from "@/lib/admin/return-to";
import { uploadPdf, xhrSender } from "@/lib/admin/pdf-upload";
import { ADMIN_ROUTES } from "@/lib/admin/routes";
import { ApiError } from "@/lib/api/types";
import { BFF_PREFIX } from "@/lib/auth/config";
import type { Locale } from "@/lib/i18n/config";
import { Link, useRouter } from "@/lib/i18n/navigation";
import { adminPresentationKeys, getPresentationsAdminApi } from "@/lib/presentations/admin-api";
import type { PresentationAdmin } from "@/lib/presentations/editor";
import { DECK_THEMES } from "@/lib/presentations/themes";
import type { PresentationTheme } from "@/lib/presentations/types";
import { cn } from "@/lib/utils/cn";
import { formatDate } from "@/lib/utils/format-date";
import { presentationPath } from "@/lib/utils/routes";
import { EditLayout } from "../edit/EditLayout";
import { PdfPreviewDialog } from "./PdfPreviewDialog";

const CARD = "border-border bg-surface flex flex-col gap-3 rounded-xl border p-4";
const FILE_INPUT =
  "file:bg-subtle file:text-ink block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:px-3 file:py-2 file:font-semibold";
const MAX_PDF_BYTES = 50 * 1024 * 1024;
const MAX_COVER_BYTES = 5 * 1024 * 1024;
const COVER_TYPES = ["image/jpeg", "image/png", "image/webp"];
/** Slaydlar rasmga aylanayotganda holat shu oraliqda so'raladi. */
const RENDER_POLL_MS = 2500;
/** `run()` xatosi → `deckEditor.pdf.errors.*` (qolgani umumiy xato). */
const ACTION_ERRORS = ["pdf_missing", "pdf_not_ready", "render_in_progress"];

/** Lokal (dev) `proxy` rejimi: BFF orqali backend'ga, oxirgi `/` siz. */
const pdfProxyUrl = (id: string) => `${BFF_PREFIX}/api/v1/admin/presentations/${id}/pdf/upload`;

const isAbort = (error: unknown) => error instanceof DOMException && error.name === "AbortError";

/** Yuklash xatosi kodi → i18n kaliti (`deckEditor.pdf.errors.*`). */
function uploadError(error: unknown): string {
  if (!(error instanceof ApiError)) return "generic";
  const field = (error.details?.file as string[] | undefined)?.[0];
  if (field === "invalid_pdf" || field === "pdf_encrypted") return field;
  if (["file_too_large", "unsupported_type", "file_empty"].includes(error.code)) return error.code;
  return "generic";
}

const formatSize = (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
/** Muharrirda ko'rsatiladigan slayd eskizlari (qolgani «Yana N ta» — ko'rgichda). */
const MAX_THUMBS = 12;

type StepState = "done" | "active" | "error" | "todo";

function StepIcon({ state }: { state: StepState }) {
  if (state === "done")
    return <CheckCircle2 className="text-success size-5 shrink-0" aria-hidden />;
  if (state === "active")
    return (
      <Loader2
        className="text-primary-600 size-5 shrink-0 animate-spin motion-reduce:animate-none"
        aria-hidden
      />
    );
  if (state === "error") return <AlertCircle className="text-danger size-5 shrink-0" aria-hidden />;
  return <Circle className="text-muted size-5 shrink-0" aria-hidden />;
}

/**
 * PDF taqdimot (`source: "pdf"`): nom, fan va PDF fayl. Slaydlar — PDF sahifalari; o'quvchi ularni
 * brauzerda pdf.js bilan bittadan ko'radi (shablon muharriri ishlatilmaydi).
 */
export function PdfDeckEditor({ initial }: { initial: PresentationAdmin }) {
  const t = useTranslations("deckEditor");
  const locale = useLocale() as Locale;
  const { role } = useAdminIdentity();
  const { toast } = useToast();
  const router = useRouter();
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const api = getPresentationsAdminApi();

  const [presentation, setPresentation] = useState(initial);
  const [title, setTitle] = useState(initial.title);
  const [subject, setSubject] = useState<PresentationTheme>(initial.subject);
  const [file, setFile] = useState<File | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [progress, setProgress] = useState(0);
  const uploadAbort = useRef<AbortController | null>(null);
  // Sahifadan chiqilsa davom etayotgan yuklash bekor qilinadi (tugallanmagan multipart tozalanadi).
  useEffect(() => () => uploadAbort.current?.abort(), []);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState<
    null | "save" | "upload" | "publish" | "unpublish" | "delete" | "render"
  >(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewPage, setPreviewPage] = useState(1);
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [cover, setCover] = useState<File | null>(null);
  const [coverKey, setCoverKey] = useState(0);
  const [coverProblem, setCoverProblem] = useState<string | null>(null);
  const [coverBusy, setCoverBusy] = useState<null | "upload" | "reset">(null);

  const published = presentation.status === "published";
  const hasFile = Boolean(presentation.pdf_url);
  const conversion = presentation.conversion_status;
  const rendering = conversion === "queued" || conversion === "processing";
  const pagesReady = conversion === "ready" && presentation.pages.length > 0;
  const changed = title !== presentation.title || subject !== presentation.subject;
  const backHref = safeAdminReturn(searchParams.get("qaytish"), ADMIN_ROUTES.presentations);

  const accept = useCallback(
    (next: PresentationAdmin) => {
      setPresentation(next);
      queryClient.setQueryData(adminPresentationKeys.detail(next.id), next);
      void queryClient.invalidateQueries({ queryKey: adminPresentationKeys.all() });
    },
    [queryClient],
  );

  // Slaydlar fonda rasmga aylanadi (backend Celery): tugaguncha holat so'rab turiladi.
  useEffect(() => {
    if (!rendering) return;
    const timer = window.setInterval(() => {
      api
        .get(presentation.id)
        .then((next) => {
          if (next.conversion_status !== "queued" && next.conversion_status !== "processing") {
            accept(next);
          } else {
            setPresentation(next);
          }
        })
        .catch(() => undefined);
    }, RENDER_POLL_MS);
    return () => window.clearInterval(timer);
  }, [rendering, api, presentation.id, accept]);

  const run = async (
    kind: NonNullable<typeof busy>,
    action: () => Promise<PresentationAdmin>,
    success: string,
  ) => {
    setBusy(kind);
    try {
      accept(await action());
      toast({ variant: "success", title: success });
      return true;
    } catch (error) {
      toast({
        variant: "error",
        title:
          error instanceof ApiError && ACTION_ERRORS.includes(error.code)
            ? t(`pdf.errors.${error.code}`)
            : t("errors.generic"),
      });
      return false;
    } finally {
      setBusy(null);
    }
  };

  const choose = (next: File | null) => {
    setProblem(null);
    // Aniq xatolar serverga yubormasdan: kengaytma va hajm.
    if (next && !next.name.toLowerCase().endsWith(".pdf")) setProblem("unsupported_type");
    else if (next && next.size > MAX_PDF_BYTES) setProblem("file_too_large");
    setFile(next);
  };

  /**
   * Darsliklar kabi: `upload-init` → R2/S3 ga bo'laklab to'g'ridan-to'g'ri PUT (baytlar BFF'dan
   * o'tmaydi) → `upload-complete` (backend faylni tekshiradi); lokal dev'da — BFF orqali.
   */
  const upload = async () => {
    if (!file) return;
    setProblem(null);
    setProgress(0);
    setBusy("upload");
    const controller = new AbortController();
    uploadAbort.current = controller;
    try {
      const next = await uploadPdf<PresentationAdmin>({
        api,
        send: xhrSender,
        bookId: presentation.id,
        file,
        proxyUrl: pdfProxyUrl(presentation.id),
        onProgress: setProgress,
        signal: controller.signal,
      });
      accept(next);
      toast({ variant: "success", title: t("pdf.uploaded") });
      setReplaceOpen(false);
      setFile(null);
      setFormKey((key) => key + 1);
    } catch (error) {
      if (!isAbort(error)) setProblem(uploadError(error));
    } finally {
      uploadAbort.current = null;
      setBusy(null);
    }
  };

  const chooseCover = (next: File | null) => {
    setCoverProblem(null);
    if (next && !COVER_TYPES.includes(next.type)) setCoverProblem("unsupported_type");
    else if (next && next.size > MAX_COVER_BYTES) setCoverProblem("file_too_large");
    setCover(next);
  };

  const uploadCover = async () => {
    if (!cover) return;
    setCoverBusy("upload");
    try {
      accept(await api.uploadCover(presentation.id, cover));
      toast({ variant: "success", title: t("pdf.cover.uploaded") });
      setCover(null);
      setCoverKey((key) => key + 1);
    } catch (error) {
      const code = error instanceof ApiError ? error.code : "";
      setCoverProblem(
        ["file_too_large", "unsupported_type"].includes(code) ? code : "unsupported_type",
      );
    } finally {
      setCoverBusy(null);
    }
  };

  const resetCover = async () => {
    setCoverBusy("reset");
    try {
      accept(await api.removeCover(presentation.id));
      toast({ variant: "success", title: t("pdf.cover.removed") });
    } catch {
      toast({ variant: "error", title: t("errors.generic") });
    } finally {
      setCoverBusy(null);
    }
  };

  const remove = async () => {
    setBusy("delete");
    try {
      await api.remove(presentation.id);
      queryClient.removeQueries({ queryKey: adminPresentationKeys.detail(presentation.id) });
      void queryClient.invalidateQueries({ queryKey: adminPresentationKeys.all() });
      toast({ variant: "success", title: t("actions.deleted") });
      router.push(ADMIN_ROUTES.presentations);
    } catch {
      toast({ variant: "error", title: t("errors.generic") });
      setBusy(null);
    }
  };

  const openPreview = (page = 1) => {
    setPreviewPage(page);
    setPreviewOpen(true);
  };

  const steps: { key: string; state: StepState; label: string; detail?: string }[] = [
    {
      key: "file",
      state: hasFile ? "done" : "todo",
      label: t(hasFile ? "pdf.steps.file" : "pdf.steps.fileMissing"),
      detail: hasFile
        ? t("pdf.current", {
            pages: presentation.slide_count,
            size: formatSize(presentation.pdf_size),
          })
        : undefined,
    },
    {
      key: "pages",
      state: pagesReady
        ? "done"
        : rendering
          ? "active"
          : conversion === "failed"
            ? "error"
            : "todo",
      label: pagesReady
        ? t("pdf.render.ready", { count: presentation.pages.length })
        : rendering
          ? t("pdf.render.processing")
          : conversion === "failed"
            ? t("pdf.steps.pagesFailed")
            : t("pdf.render.none"),
    },
    {
      key: "cover",
      state: presentation.cover_url ? "done" : "todo",
      label: presentation.custom_cover
        ? t("pdf.steps.coverCustom")
        : presentation.cover_url
          ? t("pdf.steps.cover")
          : t("pdf.steps.coverNone"),
    },
    {
      key: "publish",
      state: published ? "done" : "todo",
      label: t(published ? "pdf.steps.published" : "pdf.steps.draft"),
    },
  ];
  const nextStep = !hasFile
    ? "upload"
    : rendering
      ? "wait"
      : !pagesReady
        ? "retry"
        : published
          ? "done"
          : "publish";

  const thumbs = presentation.pages.slice(0, MAX_THUMBS);
  const hiddenThumbs = presentation.pages.length - thumbs.length;
  const showUpload = !hasFile || replaceOpen || busy === "upload";

  const main = (
    <>
      <section className={CARD} aria-labelledby="pdf-steps" data-testid="pdf-steps">
        <h2 id="pdf-steps" className="text-sm font-semibold">
          {t("pdf.steps.title")}
        </h2>
        <ol className="flex flex-col gap-2.5">
          {steps.map((step) => (
            <li
              key={step.key}
              className="flex items-start gap-2.5 text-sm"
              data-testid={`pdf-step-${step.key}`}
              data-state={step.state}
            >
              <StepIcon state={step.state} />
              <span className="flex flex-col">
                <span className={cn(step.state === "todo" && "text-muted")}>{step.label}</span>
                {step.detail && <span className="text-muted text-xs">{step.detail}</span>}
              </span>
            </li>
          ))}
        </ol>
        <p
          className={cn(
            "rounded-lg px-3 py-2 text-sm font-medium",
            nextStep === "done"
              ? "bg-success-soft text-success-soft-foreground"
              : "bg-primary-soft text-primary-soft-foreground",
          )}
          data-testid="pdf-next-step"
        >
          {t(`pdf.steps.next.${nextStep}`)}
        </p>
      </section>

      <section className={CARD} aria-labelledby="pdf-slides" data-testid="pdf-upload">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 id="pdf-slides" className="text-sm font-semibold">
              {t("pdf.slides.title")}
            </h2>
            <p className="text-muted text-xs">{t("pdf.render.note")}</p>
          </div>
          {hasFile && (
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => openPreview(1)}>
                <Eye className="size-4" aria-hidden />
                {t("pdf.view.open")}
              </Button>
              <a
                href={presentation.pdf_url ?? undefined}
                download
                target="_blank"
                rel="noopener"
                className={buttonVariants({ variant: "ghost", size: "sm" })}
                data-testid="pdf-download"
              >
                <Download className="size-4" aria-hidden />
                {t("pdf.download")}
              </a>
            </div>
          )}
        </div>

        {hasFile && (
          <div data-testid="pdf-render-status" data-status={conversion}>
            {pagesReady ? (
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
                {thumbs.map((page, index) => (
                  <li key={page.url}>
                    <button
                      type="button"
                      onClick={() => openPreview(index + 1)}
                      aria-label={t("pdf.slides.openAt", { n: index + 1 })}
                      className="group border-border bg-subtle focus-visible:ring-ring relative block w-full overflow-hidden rounded-lg border focus-visible:ring-4 focus-visible:outline-none"
                      data-testid="pdf-thumb"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- tashqi saqlash domeni */}
                      <img
                        src={page.url}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        width={page.width}
                        height={page.height}
                        className="aspect-video w-full object-contain transition-transform group-hover:scale-[1.03] motion-reduce:transition-none"
                      />
                      <span className="absolute bottom-1 left-1 rounded bg-black/65 px-1.5 text-xs font-semibold text-white tabular-nums">
                        {index + 1}
                      </span>
                    </button>
                  </li>
                ))}
                {hiddenThumbs > 0 && (
                  <li>
                    <button
                      type="button"
                      onClick={() => openPreview(MAX_THUMBS + 1)}
                      className="border-border bg-subtle text-muted hover:text-foreground flex aspect-video w-full items-center justify-center rounded-lg border text-sm font-semibold"
                    >
                      {t("pdf.slides.more", { count: hiddenThumbs })}
                    </button>
                  </li>
                )}
              </ul>
            ) : (
              <div className="border-border flex flex-col gap-3 rounded-lg border border-dashed p-4">
                {rendering ? (
                  <>
                    <p className="text-sm">
                      {t(conversion === "queued" ? "pdf.render.queued" : "pdf.render.processing")}
                    </p>
                    <ProgressBar
                      value={presentation.conversion_progress}
                      label={t("pdf.render.progress")}
                      showValue
                    />
                  </>
                ) : (
                  <>
                    <p
                      role={conversion === "failed" ? "alert" : undefined}
                      className={cn(
                        "text-sm",
                        conversion === "failed" ? "text-danger" : "text-muted",
                      )}
                    >
                      {conversion === "failed" ? t("pdf.render.failed") : t("pdf.render.none")}
                    </p>
                    <Button
                      variant="secondary"
                      className="self-start"
                      loading={busy === "render"}
                      onClick={() =>
                        void run(
                          "render",
                          () => api.renderPdf(presentation.id),
                          t("pdf.render.started"),
                        )
                      }
                    >
                      <RefreshCw className="size-4" aria-hidden />
                      {t("pdf.render.retry")}
                    </Button>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {hasFile && !showUpload && (
          <Button variant="ghost" className="self-start" onClick={() => setReplaceOpen(true)}>
            <FileText className="size-4" aria-hidden />
            {t("pdf.slides.replace")}
          </Button>
        )}

        {showUpload && (
          <div className="flex flex-col gap-3" data-testid="pdf-upload-form">
            {!hasFile && <p className="text-muted text-sm">{t("pdf.empty")}</p>}
            <label key={formKey} className="flex flex-col gap-1.5 text-sm font-medium">
              {t("pdf.file")}
              <input
                type="file"
                accept=".pdf,application/pdf"
                className={FILE_INPUT}
                onChange={(event) => choose(event.target.files?.[0] ?? null)}
              />
            </label>
            <p className="text-muted text-xs">{t("pdf.hint")}</p>
            {problem && (
              <p role="alert" className="text-danger text-sm">
                {t(`pdf.errors.${problem}`)}
              </p>
            )}
            {busy === "upload" && (
              <ProgressBar value={Math.round(progress * 100)} label={t("pdf.progress")} showValue />
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={!file || problem !== null}
                loading={busy === "upload"}
                onClick={() => void upload()}
              >
                <FileText className="size-4" aria-hidden />
                {t(hasFile ? "pdf.replace" : "pdf.upload")}
              </Button>
              {busy === "upload" ? (
                <Button variant="ghost" onClick={() => uploadAbort.current?.abort()}>
                  <X className="size-4" aria-hidden />
                  {t("pdf.cancel")}
                </Button>
              ) : (
                hasFile && (
                  <Button variant="ghost" onClick={() => setReplaceOpen(false)}>
                    {t("pdf.cancel")}
                  </Button>
                )
              )}
            </div>
          </div>
        )}
      </section>

      <section className={CARD} aria-labelledby="pdf-cover" data-testid="pdf-cover">
        <div>
          <h2 id="pdf-cover" className="text-sm font-semibold">
            {t("pdf.cover.title")}
          </h2>
          <p className="text-muted text-xs">
            {presentation.custom_cover
              ? t("pdf.cover.custom")
              : presentation.cover_url
                ? t("pdf.cover.auto")
                : t("pdf.cover.none")}
          </p>
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          {presentation.cover_url ? (
            // eslint-disable-next-line @next/next/no-img-element -- tashqi saqlash domeni
            <img
              src={presentation.cover_url}
              alt={t("pdf.cover.alt")}
              className="border-border bg-subtle aspect-video w-full shrink-0 rounded-lg border object-cover sm:max-w-64"
              data-testid="pdf-cover-image"
            />
          ) : (
            <div className="border-border bg-subtle text-muted flex aspect-video w-full shrink-0 items-center justify-center rounded-lg border sm:max-w-64">
              <ImageIcon className="size-6" aria-hidden />
            </div>
          )}
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <label key={coverKey} className="flex flex-col gap-1.5 text-sm font-medium">
              {t("pdf.cover.file")}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className={FILE_INPUT}
                onChange={(event) => chooseCover(event.target.files?.[0] ?? null)}
              />
            </label>
            {coverProblem && (
              <p role="alert" className="text-danger text-sm">
                {t(`pdf.cover.errors.${coverProblem}`)}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                disabled={!cover || coverProblem !== null}
                loading={coverBusy === "upload"}
                onClick={() => void uploadCover()}
              >
                <ImageIcon className="size-4" aria-hidden />
                {t("pdf.cover.upload")}
              </Button>
              {presentation.custom_cover && (
                <Button
                  variant="ghost"
                  loading={coverBusy === "reset"}
                  onClick={() => void resetCover()}
                >
                  <RotateCcw className="size-4" aria-hidden />
                  {t("pdf.cover.reset")}
                </Button>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className={CARD} aria-labelledby="pdf-settings">
        <h2 id="pdf-settings" className="text-sm font-semibold">
          {t("settings.title")}
        </h2>
        <p className="text-muted text-sm">
          {t("settings.topic", { title: presentation.chapter_title })}
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label={t("settings.name")}
            value={title}
            maxLength={200}
            onChange={(event) => setTitle(event.target.value)}
          />
          <Select
            label={t("settings.subject")}
            value={subject}
            options={DECK_THEMES.map((value) => ({ value, label: t(`themes.${value}`) }))}
            onChange={(value) => setSubject(value as PresentationTheme)}
          />
        </div>
        <Button
          variant="secondary"
          className="self-start"
          disabled={!title.trim() || !changed}
          loading={busy === "save"}
          onClick={() =>
            void run(
              "save",
              () => api.update(presentation.id, { title, subject }),
              t("actions.saved"),
            )
          }
        >
          <Save className="size-4" aria-hidden />
          {t("pdf.save")}
        </Button>
      </section>
    </>
  );

  const aside = (
    <>
      <section className={CARD} aria-labelledby="pdf-status">
        <h2 id="pdf-status" className="text-sm font-semibold">
          {t("actions.status")}
        </h2>
        {presentation.published_at && published && (
          <p className="text-muted text-sm">
            {t("actions.publishedAt", {
              date: formatDate(presentation.published_at, locale, "dateTime"),
            })}
          </p>
        )}
        {published ? (
          <Button
            variant="secondary"
            disabled={!canUnpublish(role)}
            title={canUnpublish(role) ? undefined : t("actions.unpublishAdminOnly")}
            loading={busy === "unpublish"}
            onClick={() =>
              void run("unpublish", () => api.unpublish(presentation.id), t("actions.unpublished"))
            }
          >
            <Undo2 className="size-4" aria-hidden />
            {t("actions.unpublish")}
          </Button>
        ) : (
          <>
            <Button
              disabled={!pagesReady}
              loading={busy === "publish"}
              onClick={() =>
                void run("publish", () => api.publish(presentation.id), t("actions.published"))
              }
            >
              <Rocket className="size-4" aria-hidden />
              {t("actions.publish")}
            </Button>
            <p className="text-muted text-xs">
              {!hasFile
                ? t("pdf.errors.pdf_missing")
                : pagesReady
                  ? t("pdf.publishHint")
                  : t("pdf.errors.pdf_not_ready")}
            </p>
          </>
        )}
        <Link
          href={presentationPath(presentation.book, presentation.chapter_id)}
          target="_blank"
          rel="noopener"
          className={buttonVariants({ variant: "ghost", className: "justify-start" })}
        >
          <ExternalLink className="size-4" aria-hidden />
          {t("actions.preview")}
        </Link>
      </section>
      {canDelete(role) && (
        <Button variant="ghost" className="text-danger" onClick={() => setConfirmDelete(true)}>
          <Trash2 className="size-4" aria-hidden />
          {t("actions.delete")}
        </Button>
      )}
    </>
  );

  return (
    <>
      <EditLayout
        backHref={backHref}
        backLabel={backHref === ADMIN_ROUTES.presentations ? t("back") : t("backToTopic")}
        title={presentation.title || presentation.chapter_title}
        badge={
          <span className="flex items-center gap-2">
            <Badge>PDF</Badge>
            <Badge variant={published ? "success" : "neutral"} data-testid="deck-status">
              {t(published ? "status.published" : "status.draft")}
            </Badge>
          </span>
        }
        asideLabel={t("actions.title")}
        main={main}
        aside={aside}
      />
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={t("actions.deleteTitle")}
        description={t("actions.deleteText")}
        confirmLabel={t("actions.delete")}
        pending={busy === "delete"}
        onConfirm={() => void remove()}
      />
      {hasFile && (
        <PdfPreviewDialog
          open={previewOpen}
          onClose={() => setPreviewOpen(false)}
          title={presentation.title || presentation.chapter_title}
          // Tayyor bo'lsa — o'quvchi ko'radigan rasmlar (tez); aks holda asl PDF (pdf.js).
          source={
            pagesReady
              ? { kind: "images", pages: presentation.pages }
              : { kind: "pdf", src: presentation.pdf_url!, pageCount: presentation.slide_count }
          }
          downloadUrl={presentation.pdf_url}
          initialPage={previewPage}
        />
      )}
    </>
  );
}
