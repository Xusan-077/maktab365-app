"use client";

import { useCallback, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCheck,
  Download,
  ExternalLink,
  FileUp,
  Rocket,
  Sparkles,
  Trash2,
  Undo2,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useAdminIdentity } from "@/components/admin/AdminRoleProvider";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { QueryError } from "@/components/admin/QueryError";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonVariants } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import { useToast } from "@/hooks/useToast";
import { canDelete, canUnpublish } from "@/lib/admin/permissions";
import { safeAdminReturn } from "@/lib/admin/return-to";
import { ADMIN_ROUTES } from "@/lib/admin/routes";
import { ApiError } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import { Link, useRouter } from "@/lib/i18n/navigation";
import {
  adminPresentationKeys,
  adminPresentationQueries,
  getPresentationsAdminApi,
} from "@/lib/presentations/admin-api";
import {
  applyImport,
  countChanges,
  draftFrom,
  duplicateSlide,
  exportFileName,
  moveItem,
  newSlide,
  removeItem,
  setIn,
  toDeckExport,
  type DeckDraft,
  type Path,
  type PresentationAdmin,
} from "@/lib/presentations/editor";
import {
  errorMapFrom,
  groupErrors,
  slideFieldErrors,
  type ErrorMap,
} from "@/lib/presentations/editor-errors";
import { DECK_THEMES, deckTheme } from "@/lib/presentations/themes";
import type { PresentationTheme, SlideType } from "@/lib/presentations/types";
import { formatDate } from "@/lib/utils/format-date";
import { presentationPath } from "@/lib/utils/routes";
import { EditLayout } from "../edit/EditLayout";
import { LeaveDialog } from "../edit/LeaveDialog";
import { SaveBar } from "../edit/SaveBar";
import { CheckResults } from "./CheckResults";
import { DeckImportDialog } from "./DeckImportDialog";
import { SampleDialog } from "./SampleDialog";
import { SlideEditorProvider } from "./fields";
import { SlideForm } from "./SlideForms";
import { SlideList } from "./SlideList";
import { SlidePreview } from "./SlidePreview";
import { HtmlDeckEditor } from "./HtmlDeckEditor";
import { PdfDeckEditor } from "./PdfDeckEditor";

const CARD = "border-border bg-surface flex flex-col gap-3 rounded-xl border p-4";

/** Saqlanmagan qoralamani ham fayl qilib beradi (format backend eksporti bilan bir xil). */
function downloadJson(draft: DeckDraft) {
  const blob = new Blob([`${JSON.stringify(toDeckExport(draft), null, 2)}\n`], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = exportFileName(draft.title);
  link.click();
  URL.revokeObjectURL(url);
}

function errorMapOf(error: unknown): ErrorMap | null {
  return error instanceof ApiError ? errorMapFrom(error.code, error.details) : null;
}

/** Admin: interaktiv prezentatsiya muharriri (`/admin/taqdimotlar/<id>`). */
export function DeckEditorView({ id }: { id: string }) {
  const { data, error, isPending, refetch } = useQuery(adminPresentationQueries.detail(id));
  if (error) return <QueryError error={error} onRetry={() => void refetch()} />;
  if (isPending) return <Skeleton className="h-96" />;
  if (data.source === "html") return <HtmlDeckEditor key={data.id} initial={data} />;
  if (data.source === "pdf") return <PdfDeckEditor key={data.id} initial={data} />;
  return <DeckEditor key={data.id} initial={data} />;
}

function DeckEditor({ initial }: { initial: PresentationAdmin }) {
  const t = useTranslations("deckEditor");
  const locale = useLocale() as Locale;
  const { role } = useAdminIdentity();
  const { toast } = useToast();
  const router = useRouter();
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const api = getPresentationsAdminApi();

  const [presentation, setPresentation] = useState(initial);
  const saved = useMemo(() => draftFrom(presentation), [presentation]);
  const [draft, setDraft] = useState<DeckDraft>(saved);
  const [selected, setSelected] = useState(0);
  /** Oxirgi tekshiruv/saqlash xatolari; `null` — tekshirilmagan (natija paneli yashirin). */
  const [check, setCheck] = useState<ErrorMap | null>(null);
  const [busy, setBusy] = useState<null | "save" | "check" | "publish" | "unpublish" | "delete">(
    null,
  );
  const [dialog, setDialog] = useState<null | "import" | "sample" | "delete">(null);

  const changes = countChanges(saved, draft);
  const guard = useUnsavedChangesGuard(changes > 0);
  const grouped = useMemo(() => groupErrors(check), [check]);
  const slide = draft.slides[selected];
  const published = presentation.status === "published";
  const backHref = safeAdminReturn(searchParams.get("qaytish"), ADMIN_ROUTES.presentations);

  const accept = useCallback(
    (next: PresentationAdmin) => {
      setPresentation(next);
      setDraft(draftFrom(next));
      queryClient.setQueryData(adminPresentationKeys.detail(next.id), next);
      void queryClient.invalidateQueries({ queryKey: adminPresentationKeys.all() });
    },
    [queryClient],
  );

  const updateSlide = useCallback(
    (path: Path, value: unknown) =>
      setDraft((current) => ({
        ...current,
        slides: current.slides.map((item, index) =>
          index === selected ? setIn(item, path, value) : item,
        ),
      })),
    [selected],
  );

  /** Tuzilma o'zgarsa (qo'shish, tartib, o'chirish) indeksli xatolar eskiradi. */
  const restructure = (slides: DeckDraft["slides"], nextSelected: number) => {
    setDraft((current) => ({ ...current, slides }));
    setSelected(Math.max(0, Math.min(nextSelected, slides.length - 1)));
    setCheck(null);
  };

  const ids = draft.slides.map((item) => item.id);
  const onAdd = (type: SlideType) => {
    const at = draft.slides.length === 0 ? 0 : selected + 1;
    const slides = [...draft.slides];
    slides.splice(at, 0, newSlide(type, ids));
    restructure(slides, at);
  };

  const save = async () => {
    setBusy("save");
    try {
      accept(
        await api.update(presentation.id, {
          title: draft.title,
          subject: draft.subject,
          theme_override: draft.theme_override,
          slides: draft.slides,
        }),
      );
      setCheck(null);
      toast({ variant: "success", title: t("actions.saved") });
    } catch (caught) {
      const map = errorMapOf(caught);
      setCheck(map);
      toast({
        variant: "error",
        title: map ? t("actions.saveFailed") : t("errors.generic"),
      });
    } finally {
      setBusy(null);
    }
  };

  const validate = async () => {
    setBusy("check");
    try {
      const preview = await api.importPreview(toDeckExport(draft));
      setCheck(preview.errors);
      if (preview.valid) toast({ variant: "success", title: t("actions.validated") });
    } catch {
      toast({ variant: "error", title: t("errors.generic") });
    } finally {
      setBusy(null);
    }
  };

  const transition = async (to: "publish" | "unpublish") => {
    setBusy(to);
    try {
      accept(
        to === "publish"
          ? await api.publish(presentation.id)
          : await api.unpublish(presentation.id),
      );
      setCheck(null);
      toast({
        variant: "success",
        title: t(to === "publish" ? "actions.published" : "actions.unpublished"),
      });
    } catch (caught) {
      const map = errorMapOf(caught);
      if (map) setCheck(map);
      toast({ variant: "error", title: t("errors.generic") });
    } finally {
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
      setDialog(null);
      router.push(ADMIN_ROUTES.presentations);
    } catch {
      toast({ variant: "error", title: t("errors.generic") });
    } finally {
      setBusy(null);
    }
  };

  const themeOptions = [
    { value: "", label: t("settings.themeAuto") },
    ...DECK_THEMES.map((value) => ({ value, label: t(`themes.${value}`) })),
  ];

  const settings = (
    <section className={CARD} aria-labelledby="deck-settings">
      <h2 id="deck-settings" className="text-sm font-semibold">
        {t("settings.title")}
      </h2>
      <p className="text-muted text-sm">
        {t("settings.topic", { title: presentation.chapter_title })}
      </p>
      <Input
        label={t("settings.name")}
        value={draft.title}
        maxLength={200}
        onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Select
          label={t("settings.subject")}
          value={draft.subject}
          options={DECK_THEMES.map((value) => ({ value, label: t(`themes.${value}`) }))}
          onChange={(value) =>
            setDraft((current) => ({ ...current, subject: value as PresentationTheme }))
          }
        />
        <Select
          label={t("settings.theme")}
          value={draft.theme_override}
          options={themeOptions}
          onChange={(value) =>
            setDraft((current) => ({
              ...current,
              theme_override: value as PresentationTheme | "",
            }))
          }
        />
      </div>
    </section>
  );

  const editor = (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-[15rem_minmax(0,1fr)]">
      <div className={CARD}>
        <SlideList
          slides={draft.slides}
          selected={selected}
          errors={grouped}
          onSelect={setSelected}
          onAdd={onAdd}
          onMove={(from, to) => restructure(moveItem(draft.slides, from, to), to)}
          onDuplicate={(index) => {
            const slides = [...draft.slides];
            slides.splice(index + 1, 0, duplicateSlide(draft.slides[index]!, ids));
            restructure(slides, index + 1);
          }}
          onRemove={(index) => restructure(removeItem(draft.slides, index), index - 1)}
        />
      </div>
      {slide && (
        <div className="flex min-w-0 flex-col gap-4">
          <section className={CARD} aria-labelledby="deck-slide-form">
            <h2 id="deck-slide-form" className="flex flex-wrap items-center gap-2 font-semibold">
              {t("slides.position", { n: selected + 1 })}
              <Badge>{t(`types.${slide.type}`)}</Badge>
            </h2>
            <SlideEditorProvider
              value={{ slide, errors: slideFieldErrors(grouped, selected), update: updateSlide }}
            >
              <SlideForm key={`${selected}-${slide.type}`} />
            </SlideEditorProvider>
          </section>
          <SlidePreview
            key={`${selected}-${slide.id}`}
            slide={slide}
            theme={deckTheme(draft.theme_override || draft.subject)}
          />
        </div>
      )}
    </div>
  );

  const aside = (
    <>
      <section className={CARD} aria-labelledby="deck-status">
        <h2 id="deck-status" className="text-sm font-semibold">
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
            onClick={() => void transition("unpublish")}
          >
            <Undo2 className="size-4" aria-hidden />
            {t("actions.unpublish")}
          </Button>
        ) : (
          <>
            <Button
              disabled={changes > 0}
              loading={busy === "publish"}
              onClick={() => void transition("publish")}
            >
              <Rocket className="size-4" aria-hidden />
              {t("actions.publish")}
            </Button>
            <p className="text-muted text-xs">
              {changes > 0 ? t("actions.saveFirst") : t("actions.publishHint")}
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

      <section className={CARD} aria-labelledby="deck-actions">
        <h2 id="deck-actions" className="text-sm font-semibold">
          {t("actions.title")}
        </h2>
        <Button variant="secondary" loading={busy === "check"} onClick={() => void validate()}>
          <CheckCheck className="size-4" aria-hidden />
          {t("actions.validate")}
        </Button>
        <Button variant="secondary" onClick={() => setDialog("import")}>
          <FileUp className="size-4" aria-hidden />
          {t("actions.import")}
        </Button>
        <Button variant="secondary" onClick={() => downloadJson(draft)}>
          <Download className="size-4" aria-hidden />
          {t("actions.export")}
        </Button>
        {changes > 0 && <p className="text-muted text-xs">{t("actions.exportHint")}</p>}
        <Button variant="secondary" onClick={() => setDialog("sample")}>
          <Sparkles className="size-4" aria-hidden />
          {t("actions.sample")}
        </Button>
      </section>

      {canDelete(role) && (
        <Button variant="ghost" className="text-danger" onClick={() => setDialog("delete")}>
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
        title={draft.title || presentation.chapter_title}
        badge={
          <Badge variant={published ? "success" : "neutral"} data-testid="deck-status">
            {t(published ? "status.published" : "status.draft")}
          </Badge>
        }
        asideLabel={t("actions.title")}
        main={
          <>
            {settings}
            {check && (
              <section className={CARD}>
                <CheckResults
                  errors={grouped}
                  slideType={(index) => draft.slides[index]?.type}
                  onSelectSlide={setSelected}
                />
              </section>
            )}
            {editor}
            <SaveBar
              count={changes}
              saving={busy === "save"}
              onSave={() => void save()}
              onReset={() => {
                setDraft(saved);
                setCheck(null);
                setSelected((index) => Math.min(index, Math.max(0, saved.slides.length - 1)));
              }}
            />
          </>
        }
        aside={aside}
      />

      <DeckImportDialog
        open={dialog === "import"}
        onOpenChange={(open) => setDialog(open ? "import" : null)}
        onApply={(preview) => {
          setDraft((current) => applyImport(current, preview));
          setSelected(0);
          setCheck(null);
          toast({ variant: "success", title: t("import.applied") });
        }}
      />
      <SampleDialog
        open={dialog === "sample"}
        onOpenChange={(open) => setDialog(open ? "sample" : null)}
        subject={draft.subject}
        onLoad={(deck) => {
          setDraft((current) => applyImport(current, deck));
          setSelected(0);
          setCheck(null);
          toast({ variant: "success", title: t("sample.loaded") });
        }}
      />
      <ConfirmDialog
        open={dialog === "delete"}
        onOpenChange={(open) => setDialog(open ? "delete" : null)}
        title={t("actions.deleteTitle")}
        description={t("actions.deleteText")}
        confirmLabel={t("actions.delete")}
        pending={busy === "delete"}
        onConfirm={() => void remove()}
      />
      <LeaveDialog open={guard.pendingHref !== null} onStay={guard.stay} onLeave={guard.leave} />
    </>
  );
}
