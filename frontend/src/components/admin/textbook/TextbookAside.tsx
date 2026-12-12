"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Copy, Eye, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button, buttonVariants } from "@/components/ui/Button";
import { useToast } from "@/hooks/useToast";
import { getAdminApi } from "@/lib/admin/api";
import type { PdfFileProblem } from "@/lib/admin/pdf-file";
import { canDelete } from "@/lib/admin/permissions";
import { ADMIN_ROOT_KEY } from "@/lib/admin/queries";
import { ADMIN_ROUTES, adminPdfBookPath, adminPdfBookPreviewPath } from "@/lib/admin/routes";
import type { AdminPdfBook, PdfBookStatus } from "@/lib/admin/types";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { Link, useRouter } from "@/lib/i18n/navigation";
import { formatBytes } from "@/lib/utils/bytes";
import { formatDate } from "@/lib/utils/format-date";
import { useAdminIdentity } from "../AdminRoleProvider";
import { ConfirmDialog } from "../ConfirmDialog";
import { DownloadButtons } from "../DownloadButtons";
import { OcrSection } from "../OcrSection";
import { BookMapSection } from "../BookMapSection";
import { PageImagesSection } from "../PageImagesSection";
import { PdfFilePicker } from "../PdfFilePicker";
import { useAdminErrorText } from "../useAdminErrorText";
import { usePdfUpload } from "../usePdfUpload";

export const ASIDE_CARD = "border-border bg-surface flex flex-col gap-3 rounded-xl border p-4";

function Details({ book }: { book: AdminPdfBook }) {
  const t = useTranslations("admin.pdfEdit");
  const locale = useLocale() as Locale;
  const rows: [string, string][] = [
    [t("info.pages"), book.has_file ? String(book.page_count) : "—"],
    [t("info.size"), book.has_file ? formatBytes(book.size_bytes) : "—"],
    [t("info.updated"), formatDate(book.updated_at, locale, "dateTime")],
  ];
  return (
    <dl className="grid grid-cols-3 gap-2 lg:grid-cols-1" data-testid="pdf-details">
      {rows.map(([label, value]) => (
        <div key={label} className="flex flex-col lg:flex-row lg:justify-between lg:gap-2">
          <dt className="text-muted text-xs lg:text-sm">{label}</dt>
          <dd className="text-sm font-medium tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Nashr qilish / yashirish: darhol bajariladi; saqlanmagan o'zgarish bo'lsa o'chiq. */
function PublishActions({ book, dirty }: { book: AdminPdfBook; dirty: boolean }) {
  const t = useTranslations("admin.pdfEdit");
  const te = useTranslations("admin.edit");
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const errorText = useAdminErrorText();
  const move = useMutation({
    mutationFn: (to: PdfBookStatus) => getAdminApi().transitionPdfBook(book.id, to),
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: ADMIN_ROOT_KEY });
      toast({
        variant: "success",
        title: t(saved.status === "published" ? "published" : "unpublished"),
      });
    },
    onError: (error) => toast({ variant: "error", title: errorText(error) }),
  });
  const targets = book.allowed_transitions.filter(
    (to): to is PdfBookStatus => to === "draft" || to === "published",
  );
  if (targets.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {targets.map((to) => (
          <Button
            key={to}
            variant={to === "published" ? "primary" : "secondary"}
            loading={move.isPending && move.variables === to}
            disabled={move.isPending || dirty || (to === "published" && !book.has_file)}
            onClick={() => move.mutate(to)}
          >
            {t(to === "published" ? "publish" : "unpublish")}
          </Button>
        ))}
      </div>
      {dirty && <p className="text-muted text-sm">{te("saveFirst")}</p>}
      {!book.has_file && book.status === "draft" && (
        <p className="text-muted text-sm">{t("publishNeedsFile")}</p>
      )}
    </div>
  );
}

/** Nusxalash va o'quvchi ko'rinishida oldindan ko'rish. */
function BookTools({ book }: { book: AdminPdfBook }) {
  const t = useTranslations("admin.pdfEdit");
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const errorText = useAdminErrorText();
  const duplicate = useMutation({
    mutationFn: () => getAdminApi().duplicatePdfBook(book.id),
    onSuccess: async (copy) => {
      await queryClient.invalidateQueries({ queryKey: ADMIN_ROOT_KEY });
      toast({ variant: "success", title: t("duplicated") });
      router.push(adminPdfBookPath(copy.id));
    },
    onError: (error) => toast({ variant: "error", title: errorText(error) }),
  });
  return (
    <div className="flex flex-wrap items-center gap-2">
      {book.has_file && (
        <Link
          href={adminPdfBookPreviewPath(book.id)}
          className={buttonVariants({ variant: "secondary", size: "sm" })}
        >
          <Eye className="size-4" aria-hidden />
          {t("preview")}
        </Link>
      )}
      <Button
        variant="secondary"
        size="sm"
        loading={duplicate.isPending}
        onClick={() => duplicate.mutate()}
      >
        <Copy className="size-4" aria-hidden />
        {t("duplicate")}
      </Button>
    </div>
  );
}

function ReplaceFile({ book }: { book: AdminPdfBook }) {
  const t = useTranslations("admin.pdfEdit");
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const errorText = useAdminErrorText();
  const upload = usePdfUpload();
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<PdfFileProblem | null>(null);

  const replace = useMutation({
    // PDF 1-beti rejimida yangi fayldan muqova qayta chiziladi; boshqa rejimda muqova o'zgarmaydi.
    mutationFn: () =>
      upload.run(book.id, file!, {
        mode: book.cover_mode === "first_page" ? "first_page" : "auto",
        image: null,
      }),
    onSuccess: async ({ coverFailed }) => {
      await queryClient.invalidateQueries({ queryKey: ADMIN_ROOT_KEY });
      setFile(null);
      toast({ variant: "success", title: t("replaced") });
      if (coverFailed) toast({ variant: "info", title: t("coverFailed") });
    },
  });

  return (
    <div className="flex flex-col gap-3">
      <PdfFilePicker
        label={t("fileLabel")}
        file={file}
        problem={problem}
        upload={upload.state}
        onCancel={upload.cancel}
        hasExisting={book.has_file}
        disabled={replace.isPending}
        onChange={(chosen, found) => {
          setFile(chosen);
          setProblem(found);
          replace.reset();
        }}
      />
      {replace.isError && (
        <p role="alert" className="text-danger text-sm">
          {errorText(replace.error)}
        </p>
      )}
      {file && (
        <div>
          <Button
            loading={replace.isPending}
            disabled={Boolean(problem)}
            onClick={() => replace.mutate()}
          >
            {t(book.has_file ? "replaceAction" : "uploadAction")}
          </Button>
        </div>
      )}
    </div>
  );
}

function DangerZone({ book }: { book: AdminPdfBook }) {
  const t = useTranslations("admin.pdfEdit");
  const te = useTranslations("admin.edit");
  const tc = useTranslations("admin.common");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const errorText = useAdminErrorText();
  const [open, setOpen] = useState(false);
  const remove = useMutation({
    mutationFn: () => getAdminApi().deletePdfBook(book.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ADMIN_ROOT_KEY });
      toast({ variant: "success", title: t("deleted") });
      router.push(ADMIN_ROUTES.pdfBooks);
    },
  });
  return (
    <section className={ASIDE_CARD} aria-labelledby="textbook-danger">
      <h2 id="textbook-danger" className="text-danger text-sm font-semibold">
        {te("dangerZone")}
      </h2>
      <p className="text-muted text-sm">{te("dangerText")}</p>
      <div>
        <Button variant="danger" size="sm" onClick={() => setOpen(true)}>
          <Trash2 className="size-4" aria-hidden />
          {tc("delete")}
        </Button>
      </div>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={t("deleteTitle")}
        description={t("deleteDescription", { title: getLocalized(book.title, locale) })}
        confirmLabel={tc("delete")}
        pending={remove.isPending}
        error={remove.isError ? errorText(remove.error) : undefined}
        onConfirm={() => remove.mutate()}
      />
    </section>
  );
}

/** Darslik tahririning o'ng ustuni: darhol bajariladigan amallar (formaga tegmaydi). */
export function TextbookAside({ book, dirty }: { book: AdminPdfBook; dirty: boolean }) {
  const t = useTranslations("admin.pdfEdit");
  const te = useTranslations("admin.edit");
  const locale = useLocale() as Locale;
  const { role } = useAdminIdentity();
  return (
    <>
      <section className={ASIDE_CARD} aria-labelledby="textbook-status">
        <h2 id="textbook-status" className="text-sm font-semibold">
          {te("actions")}
        </h2>
        <PublishActions book={book} dirty={dirty} />
        <BookTools book={book} />
      </section>
      <section className={ASIDE_CARD} aria-labelledby="textbook-file">
        <h2 id="textbook-file" className="text-sm font-semibold">
          {t(book.has_file ? "replaceTitle" : "uploadTitle")}
        </h2>
        <Details book={book} />
        <ReplaceFile book={book} />
        <DownloadButtons
          target={{ kind: "textbook", id: book.id }}
          title={getLocalized(book.title, locale)}
          hasFile={book.has_file}
          hasCover={book.cover_mode !== "auto" && Boolean(book.cover_url)}
        />
      </section>
      <PageImagesSection book={book} />
      <BookMapSection book={book} />
      <OcrSection book={book} />
      {canDelete(role) && <DangerZone book={book} />}
    </>
  );
}
