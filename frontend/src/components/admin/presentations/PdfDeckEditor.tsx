"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ExternalLink, FileText, Rocket, Save, Trash2, Undo2, X } from "lucide-react";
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
import { formatDate } from "@/lib/utils/format-date";
import { presentationPath } from "@/lib/utils/routes";
import { EditLayout } from "../edit/EditLayout";

const CARD = "border-border bg-surface flex flex-col gap-3 rounded-xl border p-4";
const FILE_INPUT =
  "file:bg-subtle file:text-ink block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:px-3 file:py-2 file:font-semibold";
const MAX_PDF_BYTES = 50 * 1024 * 1024;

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
  const [busy, setBusy] = useState<null | "save" | "upload" | "publish" | "unpublish" | "delete">(
    null,
  );
  const [confirmDelete, setConfirmDelete] = useState(false);

  const published = presentation.status === "published";
  const hasFile = Boolean(presentation.pdf_url);
  const changed = title !== presentation.title || subject !== presentation.subject;
  const backHref = safeAdminReturn(searchParams.get("qaytish"), ADMIN_ROUTES.presentations);

  const accept = (next: PresentationAdmin) => {
    setPresentation(next);
    queryClient.setQueryData(adminPresentationKeys.detail(next.id), next);
    void queryClient.invalidateQueries({ queryKey: adminPresentationKeys.all() });
  };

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
          error instanceof ApiError && error.code === "pdf_missing"
            ? t("pdf.errors.pdf_missing")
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
      setFile(null);
      setFormKey((key) => key + 1);
    } catch (error) {
      if (!isAbort(error)) setProblem(uploadError(error));
    } finally {
      uploadAbort.current = null;
      setBusy(null);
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

  const main = (
    <>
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

      <section className={CARD} aria-labelledby="pdf-file" data-testid="pdf-upload">
        <h2 id="pdf-file" className="text-sm font-semibold">
          {t("pdf.title")}
        </h2>
        {hasFile ? (
          <p className="text-sm" data-testid="pdf-current">
            <FileText className="mr-1.5 inline size-4 align-[-3px]" aria-hidden />
            {t("pdf.current", {
              pages: presentation.slide_count,
              size: formatSize(presentation.pdf_size),
            })}
          </p>
        ) : (
          <p className="text-muted text-sm">{t("pdf.empty")}</p>
        )}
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
          {busy === "upload" && (
            <Button variant="ghost" onClick={() => uploadAbort.current?.abort()}>
              <X className="size-4" aria-hidden />
              {t("pdf.cancel")}
            </Button>
          )}
        </div>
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
              disabled={!hasFile}
              loading={busy === "publish"}
              onClick={() =>
                void run("publish", () => api.publish(presentation.id), t("actions.published"))
              }
            >
              <Rocket className="size-4" aria-hidden />
              {t("actions.publish")}
            </Button>
            <p className="text-muted text-xs">
              {hasFile ? t("pdf.publishHint") : t("pdf.errors.pdf_missing")}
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
    </>
  );
}
