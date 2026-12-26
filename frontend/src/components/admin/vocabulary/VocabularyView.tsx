"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Pencil, Plus, SpellCheck, Trash2, Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/hooks/useToast";
import { canDelete } from "@/lib/admin/permissions";
import { ADMIN_ROOT_KEY } from "@/lib/admin/queries";
import { usePathname, useRouter } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { FilterBar, FilterSearch } from "@/components/admin/FilterBar";
import { TABLE_HEAD, TableFrame } from "@/components/admin/TableFrame";
import {
  getVocabularyAdminApi,
  VOCABULARY_PAGE_SIZE,
  vocabularyAdminQueries,
  type AdminWord,
  type BulkAction,
} from "@/lib/word-game/admin-api";
import {
  parseVocabularyParams,
  serializeVocabularyParams,
  type VocabularyParams,
} from "@/lib/word-game/admin-params";
import type { LevelCount } from "@/lib/word-game/api";
import { WORD_LANGUAGES, WORD_LEVELS, type WordLevel } from "@/lib/word-game/logic";
import { useAdminIdentity } from "../AdminRoleProvider";
import { Checkbox } from "../Checkbox";
import { ConfirmDialog } from "../ConfirmDialog";
import { Pagination } from "../Pagination";
import { QueryError } from "../QueryError";
import { useAdminErrorText } from "../useAdminErrorText";
import { useDebouncedSearch } from "../useDebouncedSearch";
import { useSelection } from "../useSelection";
import { ImportDialog } from "./ImportDialog";
import { WordDialog } from "./WordDialog";
import { ADMIN_ICON_BUTTON } from "../icon-button";

const ALL = "all";
type Dialog =
  | { kind: "word"; word: AdminWord | null }
  | { kind: "import" }
  | { kind: "delete"; ids: string[]; name?: string }
  | null;

/** Til × daraja bo'yicha so'zlar soni; katakni bosish ro'yxatni shu bo'yicha filtrlaydi. */
function Stats({
  rows,
  params,
  update,
}: {
  rows: LevelCount[];
  params: VocabularyParams;
  update: (patch: Partial<VocabularyParams>) => void;
}) {
  const t = useTranslations("admin.vocabulary");
  const tw = useTranslations("wordGame");
  return (
    <TableFrame>
      <table className="w-full min-w-[32rem] text-sm" data-testid="vocabulary-stats">
        <caption className="sr-only">{t("stats")}</caption>
        <thead className={TABLE_HEAD}>
          <tr>
            <th scope="col" className="px-4 py-2 text-left font-medium">
              {t("fields.language")}
            </th>
            {WORD_LEVELS.map((level) => (
              <th key={level} scope="col" className="px-2 py-2 font-medium">
                {level}
              </th>
            ))}
            <th scope="col" className="px-4 py-2 text-right font-medium">
              {t("total")}
            </th>
          </tr>
        </thead>
        <tbody className="divide-border divide-y">
          {WORD_LANGUAGES.map((language) => {
            const mine = rows.filter((row) => row.language === language);
            return (
              <tr key={language}>
                <th scope="row" className="px-4 py-1 text-left font-medium">
                  {tw(`languages.${language}`)}
                </th>
                {WORD_LEVELS.map((level) => {
                  const total = mine.find((row) => row.level === level)?.total ?? 0;
                  const active = params.language === language && params.level === level;
                  return (
                    <td key={level} className="px-1 py-1 text-center">
                      <button
                        type="button"
                        aria-pressed={active}
                        aria-label={t("statsCell", {
                          language: tw(`languages.${language}`),
                          level,
                          count: total,
                        })}
                        onClick={() =>
                          update(
                            active
                              ? { language: undefined, level: undefined }
                              : { language, level },
                          )
                        }
                        className={cn(
                          "min-h-9 w-full rounded-lg tabular-nums",
                          active ? "bg-primary-600 text-white" : "hover:bg-subtle",
                          !total && !active && "text-muted",
                        )}
                      >
                        {total}
                      </button>
                    </td>
                  );
                })}
                <td className="px-4 py-1 text-right font-bold tabular-nums">
                  {mine.reduce((sum, row) => sum + row.total, 0)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </TableFrame>
  );
}

function Filters({
  params,
  update,
}: {
  params: VocabularyParams;
  update: (patch: Partial<VocabularyParams>) => void;
}) {
  const t = useTranslations("admin.vocabulary");
  const tw = useTranslations("wordGame");
  const [search, setSearch] = useDebouncedSearch(params.q, (q) => update({ q }));
  return (
    <FilterBar
      active={[params.language, params.level, params.active !== undefined].filter(Boolean).length}
      search={<FilterSearch value={search} onChange={setSearch} label={t("search")} />}
    >
      <Select
        aria-label={t("fields.language")}
        value={params.language ?? ALL}
        searchable={false}
        options={[
          { value: ALL, label: t("allLanguages") },
          ...WORD_LANGUAGES.map((value) => ({ value, label: tw(`languages.${value}`) })),
        ]}
        onChange={(value) => update({ language: WORD_LANGUAGES.find((item) => item === value) })}
      />
      <Select
        aria-label={t("fields.level")}
        value={params.level ?? ALL}
        searchable={false}
        options={[
          { value: ALL, label: t("allLevels") },
          ...WORD_LEVELS.map((value) => ({ value, label: value })),
        ]}
        onChange={(value) => update({ level: WORD_LEVELS.find((item) => item === value) })}
      />
      <Select
        aria-label={t("fields.active")}
        value={params.active === undefined ? ALL : String(params.active)}
        searchable={false}
        options={[
          { value: ALL, label: t("allStates") },
          { value: "true", label: t("active") },
          { value: "false", label: t("inactive") },
        ]}
        onChange={(value) => update({ active: value === ALL ? undefined : value === "true" })}
      />
    </FilterBar>
  );
}

/** «So'zlar bazasi»: statistika, filtr, jadval, ommaviy amallar, import va eksport. */
export function VocabularyView() {
  const t = useTranslations("admin.vocabulary");
  const tw = useTranslations("wordGame");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { role } = useAdminIdentity();
  const errorText = useAdminErrorText();
  const params = useMemo(() => parseVocabularyParams(searchParams), [searchParams]);
  const { data, error, isPending, refetch } = useQuery(vocabularyAdminQueries.list(params));
  const stats = useQuery(vocabularyAdminQueries.stats());
  const { selected, toggle, setAll, clear } = useSelection();
  const [dialog, setDialog] = useState<Dialog>(null);

  const navigate = (next: VocabularyParams) => {
    const query = serializeVocabularyParams(next);
    router.replace(query ? `${pathname}?${query}` : pathname);
  };
  // Filtr o'zgarsa birinchi sahifa va tanlov tozalanadi (ko'rinmayotgan qatorga amal qilinmasin).
  const update = (patch: Partial<VocabularyParams>) => {
    clear();
    navigate({ ...params, page: undefined, ...patch });
  };

  const refresh = () => queryClient.invalidateQueries({ queryKey: ADMIN_ROOT_KEY });
  const failed = (cause: unknown) => toast({ variant: "error", title: errorText(cause) });

  const setActive = useMutation({
    mutationFn: (word: AdminWord) =>
      getVocabularyAdminApi().update(word.id, { is_active: !word.is_active }),
    onSuccess: refresh,
    onError: failed,
  });
  const bulk = useMutation({
    mutationFn: (input: { ids: string[]; action: BulkAction; level?: WordLevel }) =>
      getVocabularyAdminApi().bulk(input.ids, input.action, input.level),
    onSuccess: async (affected) => {
      await refresh();
      clear();
      setDialog(null);
      toast({ variant: "success", title: t("toast.bulk", { count: affected }) });
    },
    onError: failed,
  });
  const download = (target: Parameters<ReturnType<typeof getVocabularyAdminApi>["download"]>[0]) =>
    void getVocabularyAdminApi().download(target).catch(failed);

  const rows = data?.results ?? [];
  const ids = [...selected];
  const allSelected = rows.length > 0 && rows.every((row) => selected.has(row.id));
  const filtered = Boolean(
    params.q || params.language || params.level || params.active !== undefined,
  );
  const defaultLanguage = params.language ?? "en";

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("description")}
        action={
          <Button onClick={() => setDialog({ kind: "word", word: null })}>
            <Plus className="size-4" aria-hidden />
            {t("new")}
          </Button>
        }
      />
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={() => setDialog({ kind: "import" })}>
          <Upload className="size-4" aria-hidden />
          {t("importButton")}
        </Button>
        {(["csv", "xlsx"] as const).map((kind) => (
          <Button
            key={kind}
            variant="secondary"
            size="sm"
            onClick={() => download({ kind, params })}
          >
            <Download className="size-4" aria-hidden />
            {t("export", { kind: kind === "csv" ? "CSV" : "Excel" })}
          </Button>
        ))}
        <Button variant="ghost" size="sm" onClick={() => download("sample")}>
          <Download className="size-4" aria-hidden />
          {t("import.sample")}
        </Button>
      </div>

      {stats.data && <Stats rows={stats.data} params={params} update={update} />}
      <Filters params={params} update={update} />

      {ids.length > 0 && (
        <div
          className="border-border bg-subtle flex flex-wrap items-center gap-2 rounded-xl border p-3"
          data-testid="bulk-bar"
        >
          <b className="text-sm">{t("selected", { count: ids.length })}</b>
          <div className="w-40">
            <Select
              aria-label={t("bulkLevel")}
              placeholder={t("bulkLevel")}
              value=""
              searchable={false}
              options={WORD_LEVELS.map((value) => ({ value, label: value }))}
              onChange={(value) =>
                bulk.mutate({ ids, action: "set_level", level: value as WordLevel })
              }
            />
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => bulk.mutate({ ids, action: "activate" })}
          >
            {t("activate")}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => bulk.mutate({ ids, action: "deactivate" })}
          >
            {t("deactivate")}
          </Button>
          {canDelete(role) && (
            <Button variant="danger" size="sm" onClick={() => setDialog({ kind: "delete", ids })}>
              <Trash2 className="size-4" aria-hidden />
              {t("delete")}
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={clear}>
            {t("clearSelection")}
          </Button>
        </div>
      )}

      {error ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : isPending ? (
        <div role="status" aria-label={t("loading")} className="flex flex-col gap-2">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={SpellCheck}
          action={
            filtered ? undefined : (
              <Button onClick={() => setDialog({ kind: "import" })}>{t("importButton")}</Button>
            )
          }
        >
          {t(filtered ? "emptyFiltered" : "empty")}
        </EmptyState>
      ) : (
        <>
          <TableFrame>
            <table className="w-full text-sm sm:min-w-[46rem]">
              <caption className="sr-only">{t("title")}</caption>
              <thead className={TABLE_HEAD}>
                <tr>
                  <th scope="col" className="w-10 px-2 py-3 sm:px-4">
                    <Checkbox
                      aria-label={t("selectAll")}
                      checked={allSelected}
                      onChange={(event) =>
                        setAll(
                          rows.map((row) => row.id),
                          event.target.checked,
                        )
                      }
                    />
                  </th>
                  {(
                    ["word", "translation", "language", "level", "partOfSpeech", "active"] as const
                  ).map((column) => (
                    <th
                      key={column}
                      scope="col"
                      className={cn(
                        "px-2 py-3 font-medium sm:px-4",
                        column !== "word" && column !== "active" && "max-sm:hidden",
                      )}
                    >
                      {t(`fields.${column}`)}
                    </th>
                  ))}
                  <th scope="col" className="px-2 py-3 sm:px-4">
                    <span className="sr-only">{t("actions")}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {rows.map((word) => (
                  <tr
                    key={word.id}
                    data-testid="word-row"
                    className={cn(!word.is_active && "bg-subtle/50")}
                  >
                    <td className="px-2 py-2 sm:px-4">
                      <Checkbox
                        aria-label={t("select", { word: word.word })}
                        checked={selected.has(word.id)}
                        onChange={() => toggle(word.id)}
                      />
                    </td>
                    <td className="px-2 py-2 [overflow-wrap:anywhere] sm:px-4">
                      <span className="font-medium" lang={word.language}>
                        {word.word}
                      </span>
                      <span className="block sm:hidden">{word.translation}</span>
                      <span className="text-muted block text-xs sm:hidden">
                        {tw(`languages.${word.language}`)} · {word.level}
                      </span>
                    </td>
                    <td className="px-4 py-2 max-sm:hidden">{word.translation}</td>
                    <td className="px-4 py-2 whitespace-nowrap max-sm:hidden">
                      {tw(`languages.${word.language}`)}
                    </td>
                    <td className="px-4 py-2 max-sm:hidden">{word.level}</td>
                    <td className="text-muted px-4 py-2 max-sm:hidden">
                      {!word.part_of_speech
                        ? "—"
                        : t.has(`pos.${word.part_of_speech}`)
                          ? t(`pos.${word.part_of_speech}`)
                          : word.part_of_speech}
                    </td>
                    <td className="px-2 py-2 sm:px-4">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={word.is_active}
                        aria-label={t("toggle", { word: word.word })}
                        disabled={setActive.isPending}
                        onClick={() => setActive.mutate(word)}
                        className={cn(
                          "relative inline-flex h-6 w-11 items-center rounded-full transition-colors disabled:opacity-50",
                          word.is_active ? "bg-primary-600" : "bg-border",
                        )}
                      >
                        <span
                          aria-hidden
                          className={cn(
                            "bg-surface size-5 rounded-full shadow-sm transition-transform",
                            word.is_active ? "translate-x-[1.375rem]" : "translate-x-0.5",
                          )}
                        />
                      </button>
                    </td>
                    <td className="py-1 pr-1 pl-0 sm:px-4">
                      <div className="flex justify-end gap-0.5">
                        <Button
                          variant="ghost"
                          size="icon"
                          className={ADMIN_ICON_BUTTON}
                          aria-label={t("edit", { word: word.word })}
                          onClick={() => setDialog({ kind: "word", word })}
                        >
                          <Pencil className="size-5" aria-hidden />
                        </Button>
                        {canDelete(role) && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className={cn(ADMIN_ICON_BUTTON, "hover:text-danger")}
                            aria-label={t("deleteOne", { word: word.word })}
                            onClick={() =>
                              setDialog({ kind: "delete", ids: [word.id], name: word.word })
                            }
                          >
                            <Trash2 className="size-5" aria-hidden />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableFrame>
          <Pagination
            page={params.page ?? 1}
            pageSize={VOCABULARY_PAGE_SIZE}
            total={data.count}
            onPageChange={(page) => navigate({ ...params, page })}
          />
        </>
      )}

      {dialog?.kind === "word" && (
        <WordDialog
          word={dialog.word}
          defaultLanguage={defaultLanguage}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === "import" && (
        <ImportDialog defaultLanguage={defaultLanguage} onClose={() => setDialog(null)} />
      )}
      <ConfirmDialog
        open={dialog?.kind === "delete"}
        onOpenChange={(open) => !open && setDialog(null)}
        title={t("deleteTitle")}
        description={
          dialog?.kind === "delete"
            ? dialog.name
              ? t("deleteText", { word: dialog.name })
              : t("deleteMany", { count: dialog.ids.length })
            : ""
        }
        confirmLabel={t("delete")}
        pending={bulk.isPending}
        onConfirm={() => {
          if (dialog?.kind === "delete") bulk.mutate({ ids: dialog.ids, action: "delete" });
        }}
      />
    </>
  );
}
