"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Download,
  Eye,
  EyeOff,
  Globe,
  Pencil,
  Presentation,
  RotateCw,
  Trash2,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { FilterBar, FilterSearch } from "@/components/admin/FilterBar";
import { useDebouncedSearch } from "@/components/admin/useDebouncedSearch";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { OverflowMenu, type OverflowMenuItem } from "@/components/ui/OverflowMenu";
import { EmptyState } from "@/components/ui/EmptyState";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/hooks/useToast";
import {
  DECK_KINDS,
  DECK_STATUSES,
  deckListQuery,
  hasDeckFilters,
  type DeckKindFilter,
  type DeckListParams,
} from "@/lib/admin/deck-list";
import { canDelete, canUnpublish } from "@/lib/admin/permissions";
import { adminQueries } from "@/lib/admin/queries";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { presentationKeys } from "@/lib/presentations/queries";
import { ADMIN_DECKS_PAGE_SIZE, getTemplateDecksAdminApi } from "@/lib/template-decks/admin-api";
import { deckKeys, deckQueries } from "@/lib/template-decks/queries";
import type { DeckAdmin, DeckStatus } from "@/lib/template-decks/types";
import { formatDate } from "@/lib/utils/format-date";
import { GRADES } from "@/types/catalog";
import type { LocalizedText } from "@/types/i18n";
import { useAdminIdentity } from "../AdminRoleProvider";
import { ConfirmDialog } from "../ConfirmDialog";
import { Pagination } from "../Pagination";
import { QueryError } from "../QueryError";
import { useAdminErrorText } from "../useAdminErrorText";
import { deckFiles, useDeckDownload } from "./DeckDownloadButtons";
import { deckBadge, deckFileMissing, isEditableDeck, isRendering } from "./deck-meta";

const ALL = "all";

/** Qidiruv, sinf chiplari, tur/holat/fan (hammasi URL'da — `lib/admin/deck-list.ts`). */
function Filters({
  params,
  update,
  total,
}: {
  params: DeckListParams;
  update: (patch: Partial<DeckListParams>) => void;
  total: number | null;
}) {
  const t = useTranslations("templateDecks.admin.filters");
  const tl = useTranslations("templateDecks.admin.add.list");
  const locale = useLocale() as Locale;
  const subjects = useQuery(adminQueries.subjects());
  const [search, setSearch] = useDebouncedSearch(params.search, (value) =>
    update({ search: value || undefined }),
  );
  const subjectOptions = [
    { value: ALL, label: t("subjectAll") },
    ...(subjects.data ?? [])
      .filter(
        (subject) =>
          !params.grade ||
          subject.slug === params.subject ||
          (subject.grades ?? []).includes(params.grade),
      )
      .map((subject) => ({ value: subject.slug, label: getLocalized(subject.title, locale) })),
  ];

  return (
    <div className="flex flex-col gap-3">
      <FilterBar
        label={t("label")}
        active={[params.grade, params.kind, params.status, params.subject].filter(Boolean).length}
        search={<FilterSearch value={search} onChange={setSearch} label={tl("search")} />}
      >
        <Select
          aria-label={t("grade")}
          value={params.grade ? String(params.grade) : ALL}
          searchable={false}
          options={[
            { value: ALL, label: t("gradeAll") },
            ...GRADES.map((grade) => ({ value: String(grade), label: t("gradeValue", { grade }) })),
          ]}
          onChange={(value) => update({ grade: value === ALL ? undefined : Number(value) })}
        />
        <Select
          aria-label={t("kind")}
          value={params.kind ?? ALL}
          searchable={false}
          options={[
            { value: ALL, label: t("kindAll") },
            ...DECK_KINDS.map((kind) => ({ value: kind, label: t(`kinds.${kind}`) })),
          ]}
          onChange={(value) =>
            update({ kind: value === ALL ? undefined : (value as DeckKindFilter) })
          }
        />
        <Select
          aria-label={t("status")}
          value={params.status ?? ALL}
          searchable={false}
          options={[
            { value: ALL, label: t("statusAll") },
            ...DECK_STATUSES.map((status) => ({
              value: status,
              label: t(`statuses.${status}`),
            })),
          ]}
          onChange={(value) =>
            update({ status: value === ALL ? undefined : (value as DeckStatus) })
          }
        />
        <Select
          aria-label={t("subject")}
          value={params.subject ?? ALL}
          options={subjectOptions}
          onChange={(value) => update({ subject: value === ALL ? undefined : value })}
        />
      </FilterBar>
      <div className="text-muted flex min-h-8 flex-wrap items-center gap-3 text-sm">
        {total !== null && <span data-testid="deck-found">{t("found", { count: total })}</span>}
        {hasDeckFilters(params) && (
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5"
            onClick={() =>
              update({
                search: undefined,
                kind: undefined,
                status: undefined,
                grade: undefined,
                subject: undefined,
              })
            }
          >
            <X className="size-4" aria-hidden="true" />
            {t("reset")}
          </Button>
        )}
      </div>
    </div>
  );
}

/** Ro'yxat qatoridagi kichik muqova (16:9; yo'q bo'lsa — tur belgisi). */
function DeckThumb({ deck }: { deck: DeckAdmin }) {
  return (
    <span
      aria-hidden
      className="border-border bg-subtle text-muted relative flex aspect-video w-28 shrink-0 items-center justify-center overflow-hidden rounded-lg border"
    >
      {deck.cover_url ? (
        // eslint-disable-next-line @next/next/no-img-element -- R2/S3 ommaviy URL, optimizatsiyasiz
        <img src={deck.cover_url} alt="" className="size-full object-cover" loading="lazy" />
      ) : (
        <Presentation className="size-6" />
      )}
    </span>
  );
}

/**
 * Qator amallari: bitta ko'rinadigan (Tahrirlash; tahrirlab bo'lmasa Ko'rish), render xatosida
 * «Qayta tayyorlash», qolgani «⋯» menyusida.
 */
function DeckActions({
  deck,
  canHide,
  canRemove,
  retrying,
  toggling,
  onRetry,
  onEdit,
  onPreview,
  onToggle,
  onDelete,
}: {
  deck: DeckAdmin;
  canHide: boolean;
  canRemove: boolean;
  retrying: boolean;
  toggling: boolean;
  onRetry: () => void;
  onEdit: () => void;
  onPreview: () => void;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const t = useTranslations("templateDecks.admin.add.list");
  const tr = useTranslations("templateDecks.admin.row");
  const download = useDeckDownload(deck);
  const editable = isEditableDeck(deck);
  const published = deck.status === "published";
  const view = {
    id: "view",
    label: tr("view"),
    icon: <Eye className="size-4" />,
    onSelect: onPreview,
  };

  const items: OverflowMenuItem[] = [
    ...(editable ? [{ ...view, testId: "deck-view" }] : []),
    ...deckFiles(deck).map((kind) => ({
      id: kind,
      label: kind === "pdf" ? tr("downloadPdfLabel") : tr("downloadPptxLabel"),
      icon: <Download className="size-4" />,
      onSelect: () => download.mutate(kind),
      testId: `deck-download-${kind}`,
    })),
    ...(canHide
      ? [
          {
            id: "visibility",
            label: published ? t("unpublish") : t("publish"),
            icon: published ? <EyeOff className="size-4" /> : <Globe className="size-4" />,
            onSelect: onToggle,
            testId: "deck-visibility",
          },
        ]
      : []),
    ...(canRemove
      ? [
          {
            id: "delete",
            label: t("delete"),
            icon: <Trash2 className="size-4" />,
            onSelect: onDelete,
            danger: true,
            testId: "deck-delete",
          },
        ]
      : []),
  ];

  return (
    <div className="flex flex-wrap items-center justify-end gap-1">
      {deck.render_status === "failed" && (
        <Button variant="ghost" size="sm" className="gap-1.5" loading={retrying} onClick={onRetry}>
          <RotateCw className="size-4" aria-hidden="true" />
          {t("retryRender")}
        </Button>
      )}
      {editable ? (
        <Button variant="secondary" size="sm" className="gap-1.5" onClick={onEdit}>
          <Pencil className="size-4" aria-hidden="true" />
          {t("edit")}
        </Button>
      ) : (
        <Button
          variant="secondary"
          size="sm"
          className="gap-1.5"
          onClick={onPreview}
          data-testid="deck-view"
        >
          <Eye className="size-4" aria-hidden="true" />
          {tr("view")}
        </Button>
      )}
      <OverflowMenu
        items={items}
        label={tr("more", { name: deck.topic || deck.title })}
        busy={toggling || download.isPending}
        testId="deck-more"
      />
    </div>
  );
}

/**
 * Admin taqdimotlar ro'yxati (barcha manbalar): filtrlar va ikkala tur (PPTX shablon, PDF) uchun
 * bir xil amallar — ko'rish (modal), PDF/PPTX yuklab olish, tahrirlash, saytda ko'rsatish/
 * yashirish, o'chirish. Eski `template`/`html` taqdimotlar ham shu qatorda (tahrirlashsiz).
 */
export function DeckList({
  params,
  onParamsChange,
  editingId,
  onEdit,
  onPreview,
}: {
  params: DeckListParams;
  onParamsChange: (next: DeckListParams) => void;
  editingId: string | null;
  onEdit: (deck: DeckAdmin) => void;
  onPreview: (deck: DeckAdmin) => void;
}) {
  const t = useTranslations("templateDecks.admin.add.list");
  const tr = useTranslations("templateDecks.admin.row");
  const tf = useTranslations("templateDecks.admin.filters");
  const locale = useLocale() as Locale;
  const { role } = useAdminIdentity();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const errorText = useAdminErrorText();
  const [toDelete, setToDelete] = useState<DeckAdmin | null>(null);

  const list = useQuery(deckQueries.adminList(deckListQuery(params)));
  const refresh = () => queryClient.invalidateQueries({ queryKey: deckKeys.admin });
  const publicRefresh = () => queryClient.invalidateQueries({ queryKey: presentationKeys.root });
  const update = (patch: Partial<DeckListParams>) =>
    onParamsChange({ ...params, ...patch, page: "page" in patch ? patch.page : undefined });

  const remove = useMutation({
    mutationFn: (deck: DeckAdmin) => getTemplateDecksAdminApi().remove(deck.id),
    onSuccess: async () => {
      setToDelete(null);
      toast({ variant: "success", title: t("deleted") });
      await Promise.all([refresh(), publicRefresh()]);
    },
  });
  const rerender = useMutation({
    mutationFn: (deck: DeckAdmin) => getTemplateDecksAdminApi().render(deck.id),
    onSuccess: () => refresh(),
    onError: (error) => toast({ variant: "error", title: errorText(error) }),
  });
  const visibility = useMutation({
    mutationFn: (deck: DeckAdmin) =>
      deck.status === "published"
        ? getTemplateDecksAdminApi().unpublish(deck.id)
        : getTemplateDecksAdminApi().publish(deck.id),
    onSuccess: async (deck) => {
      toast({
        variant: "success",
        title: t(deck.status === "published" ? "published" : "unpublished"),
      });
      await Promise.all([refresh(), publicRefresh()]);
    },
    onError: (error) => toast({ variant: "error", title: errorText(error) }),
  });

  const rows = list.data?.results ?? [];
  const total = list.data?.count ?? 0;

  return (
    <section aria-labelledby="deck-list-title" className="flex flex-col gap-4">
      <h2 id="deck-list-title" className="sr-only">
        {t("title")}
      </h2>
      <Filters params={params} update={update} total={list.data ? total : null} />

      {list.isError ? (
        <QueryError error={list.error} onRetry={() => void list.refetch()} />
      ) : list.isPending ? (
        <Skeleton className="h-40" />
      ) : rows.length === 0 ? (
        <EmptyState icon={Presentation}>
          {hasDeckFilters(params) ? tf("empty") : t("empty")}
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-2" data-testid="deck-list">
          {rows.map((deck) => {
            const subject = deck.subject_title
              ? getLocalized(deck.subject_title as LocalizedText, locale)
              : deck.subject;
            const book = deck.chapter
              ? getLocalized(deck.chapter.book_title as LocalizedText, locale)
              : null;
            const rendering = isRendering(deck);
            const failed = deck.render_status === "failed";
            const noFile = deckFileMissing(deck);
            const published = deck.status === "published";
            return (
              <li
                key={deck.id}
                className="border-border bg-surface flex flex-col gap-3 rounded-xl border p-3 lg:flex-row lg:items-center"
                aria-current={editingId === deck.id ? "true" : undefined}
              >
                <button
                  type="button"
                  onClick={() => onPreview(deck)}
                  className="focus-visible:ring-ring flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left focus-visible:ring-4 focus-visible:outline-none"
                  aria-label={`${tr("view")}: ${deck.topic || deck.title}`}
                >
                  <DeckThumb deck={deck} />
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="font-semibold text-balance">{deck.topic || deck.title}</span>
                    <span className="text-muted text-sm">
                      {subject} · {tf("gradeValue", { grade: deck.grade })}
                      {book ? ` · ${book}` : ` · ${tr("free")}`}
                    </span>
                    <span className="text-muted flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                      <Badge variant={deck.pptx_template ? "primary" : "neutral"}>
                        {deckBadge(deck)}
                      </Badge>
                      {rendering ? (
                        <Badge variant="accent" data-testid="deck-rendering">
                          {t("rendering")}
                        </Badge>
                      ) : failed ? (
                        <Badge variant="danger" data-testid="deck-render-failed">
                          {t("renderFailed", {
                            reason: t.has(`renderErrors.${deck.render_error}`)
                              ? t(`renderErrors.${deck.render_error}` as never)
                              : t("renderErrors.render_failed"),
                          })}
                        </Badge>
                      ) : noFile ? (
                        <Badge variant="danger">{t("noFile")}</Badge>
                      ) : (
                        <span>
                          {t(deck.source === "pdf" ? "pages" : "slides", {
                            count: deck.slide_count,
                          })}
                        </span>
                      )}
                      {!published && <Badge variant="accent">{t("hidden")}</Badge>}
                      <span>
                        {t("updatedAt")}: {formatDate(deck.updated_at, locale, "dateTime")}
                      </span>
                    </span>
                  </span>
                </button>
                <DeckActions
                  deck={deck}
                  canHide={!published || canUnpublish(role)}
                  canRemove={canDelete(role)}
                  retrying={rerender.isPending && rerender.variables?.id === deck.id}
                  toggling={visibility.isPending && visibility.variables?.id === deck.id}
                  onRetry={() => rerender.mutate(deck)}
                  onEdit={() => onEdit(deck)}
                  onPreview={() => onPreview(deck)}
                  onToggle={() => visibility.mutate(deck)}
                  onDelete={() => setToDelete(deck)}
                />
              </li>
            );
          })}
        </ul>
      )}

      <Pagination
        page={params.page ?? 1}
        pageSize={ADMIN_DECKS_PAGE_SIZE}
        total={total}
        onPageChange={(page) => update({ page })}
      />

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={t("deleteTitle")}
        description={toDelete ? t("deleteText", { topic: toDelete.topic }) : ""}
        confirmLabel={t("delete")}
        pending={remove.isPending}
        error={remove.isError ? errorText(remove.error) : undefined}
        onConfirm={() => toDelete && remove.mutate(toDelete)}
      />
    </section>
  );
}
