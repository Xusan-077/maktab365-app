"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ExternalLink, FileCode2, Rocket, Save, Trash2, Undo2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useAdminIdentity } from "@/components/admin/AdminRoleProvider";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonVariants } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/hooks/useToast";
import { canDelete, canUnpublish } from "@/lib/admin/permissions";
import { safeAdminReturn } from "@/lib/admin/return-to";
import { ADMIN_ROUTES } from "@/lib/admin/routes";
import { ApiError } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import { Link, useRouter } from "@/lib/i18n/navigation";
import { adminPresentationKeys, getPresentationsAdminApi } from "@/lib/presentations/admin-api";
import type { PresentationAdmin } from "@/lib/presentations/editor";
import { formatDate } from "@/lib/utils/format-date";
import { presentationPath } from "@/lib/utils/routes";
import { EditLayout } from "../edit/EditLayout";

const CARD = "border-border bg-surface flex flex-col gap-3 rounded-xl border p-4";
const FILE_INPUT =
  "file:bg-subtle file:text-ink block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:px-3 file:py-2 file:font-semibold";

/** Yuklash xatosi kodi → i18n kaliti (`deckEditor.html.errors.*`). */
function uploadError(error: unknown): string {
  if (!(error instanceof ApiError)) return "generic";
  const field = (error.details?.file as string[] | undefined)?.[0];
  if (field === "no_slides") return "no_slides";
  if (["file_too_large", "unsupported_type", "file_empty"].includes(error.code)) return error.code;
  return "generic";
}

const formatSize = (bytes: number) => `${(bytes / 1024).toFixed(0)} KB`;

/**
 * Tayyor HTML taqdimot (`source: "html"`): fayl va muqova yuklash, nom, nashr. Slaydlar fayl
 * ichida — shablon muharriri ishlatilmaydi; o'quvchi uni sandbox iframe'da ko'radi.
 */
export function HtmlDeckEditor({ initial }: { initial: PresentationAdmin }) {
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
  const [file, setFile] = useState<File | null>(null);
  const [cover, setCover] = useState<File | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState<null | "save" | "upload" | "publish" | "unpublish" | "delete">(
    null,
  );
  const [confirmDelete, setConfirmDelete] = useState(false);

  const published = presentation.status === "published";
  const hasFile = Boolean(presentation.html_url);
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
      if (kind === "upload") setProblem(uploadError(error));
      else
        toast({
          variant: "error",
          title:
            error instanceof ApiError && error.code === "html_missing"
              ? t("html.errors.html_missing")
              : t("errors.generic"),
        });
      return false;
    } finally {
      setBusy(null);
    }
  };

  const upload = async () => {
    if (!file) return;
    setProblem(null);
    const ok = await run(
      "upload",
      () => api.uploadHtml(presentation.id, file, cover),
      t("html.uploaded"),
    );
    if (ok) {
      setFile(null);
      setCover(null);
      setFormKey((key) => key + 1);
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
      <section className={CARD} aria-labelledby="html-settings">
        <h2 id="html-settings" className="text-sm font-semibold">
          {t("settings.title")}
        </h2>
        <p className="text-muted text-sm">
          {t("settings.topic", { title: presentation.chapter_title })}
        </p>
        <Input
          label={t("settings.name")}
          value={title}
          maxLength={200}
          onChange={(event) => setTitle(event.target.value)}
        />
        <Button
          variant="secondary"
          className="self-start"
          disabled={!title.trim() || title === presentation.title}
          loading={busy === "save"}
          onClick={() =>
            void run("save", () => api.update(presentation.id, { title }), t("actions.saved"))
          }
        >
          <Save className="size-4" aria-hidden />
          {t("html.saveTitle")}
        </Button>
      </section>

      <section className={CARD} aria-labelledby="html-file" data-testid="html-upload">
        <h2 id="html-file" className="text-sm font-semibold">
          {t("html.title")}
        </h2>
        {hasFile ? (
          <p className="text-sm" data-testid="html-current">
            <FileCode2 className="mr-1.5 inline size-4 align-[-3px]" aria-hidden />
            {t("html.current", {
              slides: presentation.slide_count,
              size: formatSize(presentation.html_size),
            })}
          </p>
        ) : (
          <p className="text-muted text-sm">{t("html.empty")}</p>
        )}
        {presentation.cover_url && (
          // eslint-disable-next-line @next/next/no-img-element -- tashqi saqlash domeni
          <img
            src={presentation.cover_url}
            alt={t("html.coverAlt")}
            className="aspect-video w-full max-w-sm rounded-lg border object-cover"
          />
        )}
        <div key={formKey} className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            {t("html.file")}
            <input
              type="file"
              accept=".html,text/html"
              className={FILE_INPUT}
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            {t("html.cover")}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className={FILE_INPUT}
              onChange={(event) => setCover(event.target.files?.[0] ?? null)}
            />
          </label>
        </div>
        <p className="text-muted text-xs">{t("html.hint")}</p>
        {problem && (
          <p role="alert" className="text-danger text-sm">
            {t(`html.errors.${problem}`)}
          </p>
        )}
        <Button
          className="self-start"
          disabled={!file}
          loading={busy === "upload"}
          onClick={() => void upload()}
        >
          <FileCode2 className="size-4" aria-hidden />
          {t(hasFile ? "html.replace" : "html.upload")}
        </Button>
      </section>
    </>
  );

  const aside = (
    <>
      <section className={CARD} aria-labelledby="html-status">
        <h2 id="html-status" className="text-sm font-semibold">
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
              {hasFile ? t("html.publishHint") : t("html.errors.html_missing")}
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
            <Badge>HTML</Badge>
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
