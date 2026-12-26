"use client";

import { useId, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Plus, School, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/hooks/useToast";
import { canDelete, canSeeUsers } from "@/lib/admin/permissions";
import {
  adminSchoolQueries,
  adminSchoolsApi,
  type AdminSchool,
  type PendingSchool,
} from "@/lib/admin/schools";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { schoolQueries } from "@/lib/schools/api";
import { cn } from "@/lib/utils/cn";
import { useAdminIdentity } from "../AdminRoleProvider";
import { ConfirmDialog } from "../ConfirmDialog";
import { FilterBar, FilterSearch } from "../FilterBar";
import { ADMIN_ICON_BUTTON } from "../icon-button";
import { Pagination } from "../Pagination";
import { QueryError } from "../QueryError";
import { useAdminErrorText } from "../useAdminErrorText";
import { useDebouncedSearch } from "../useDebouncedSearch";
import { SchoolForms } from "./SchoolForms";
import { SchoolUsers } from "./SchoolUsers";

const PAGE_SIZE = 20;
const ALL = "all";

interface Filter {
  page: number;
  search?: string;
  region: string;
  district: string;
}
const NO_FILTER: Filter = { page: 1, search: undefined, region: "", district: "" };

function usePlace() {
  const locale = useLocale() as Locale;
  return ({ district }: Pick<PendingSchool, "district">) =>
    `${getLocalized(district.region.name, locale)}, ${getLocalized(district.name, locale)}`;
}

/** O'quvchilar yozgan, ro'yxatda yo'q raqamlar. */
function PendingQueue() {
  const t = useTranslations("admin.schools");
  const place = usePlace();
  const { toast } = useToast();
  const errorText = useAdminErrorText();
  const queryClient = useQueryClient();
  const { data, error, refetch } = useQuery(adminSchoolQueries.pending());

  const decide = useMutation({
    mutationFn: async ({ item, approve }: { item: PendingSchool; approve: boolean }) => {
      const key = { district: item.district.code, number: item.number };
      await (approve ? adminSchoolsApi.approve(key) : adminSchoolsApi.reject(key));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminSchoolQueries.root }),
    onError: (failure) => toast({ variant: "error", title: errorText(failure) }),
  });

  if (error) return <QueryError error={error} onRetry={() => void refetch()} />;
  if (!data?.length) return null;
  return (
    <section aria-labelledby="schools-pending" className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h2 id="schools-pending" className="text-lg font-semibold">
          {t("pending", { count: data.length })}
        </h2>
        <p className="text-muted text-sm">{t("pendingHint")}</p>
      </div>
      <ul className="flex flex-col gap-2" data-testid="pending-schools">
        {data.map((item) => (
          <li
            key={`${item.district.code}-${item.number}`}
            className="border-border bg-surface flex flex-wrap items-center gap-3 rounded-xl border p-4"
          >
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{t("numbered", { number: item.number })}</p>
              <p className="text-muted text-sm">
                {place(item)} · {t("users", { count: item.users })}
              </p>
            </div>
            <Button
              disabled={decide.isPending}
              onClick={() => decide.mutate({ item, approve: true })}
            >
              {t("approve")}
            </Button>
            <Button
              variant="secondary"
              disabled={decide.isPending}
              onClick={() => decide.mutate({ item, approve: false })}
            >
              {t("reject")}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Viloyat va tuman filtri: «Barchasi» bilan, viloyatning o'zi ham yetarli. */
function PlaceFilters({
  region,
  district,
  onChange,
}: {
  region: string;
  district: string;
  onChange: (region: string, district: string) => void;
}) {
  const t = useTranslations("admin.schools");
  const locale = useLocale() as Locale;
  const { data: regions = [] } = useQuery(schoolQueries.regions());
  const districts = regions.find((item) => String(item.code) === region)?.districts ?? [];
  const options = (all: string, items: { code: number; name: { uz: string; ru?: string } }[]) => [
    { value: ALL, label: all },
    ...items.map((item) => ({ value: String(item.code), label: getLocalized(item.name, locale) })),
  ];
  const value = (next: string) => (next === ALL ? "" : next);
  return (
    <>
      <Select
        aria-label={t("region")}
        value={region || ALL}
        options={options(t("allRegions"), regions)}
        onChange={(next) => onChange(value(next), "")}
      />
      <Select
        aria-label={t("district")}
        value={district || ALL}
        disabled={!region}
        options={options(t("allDistricts"), districts)}
        onChange={(next) => onChange(region, value(next))}
      />
    </>
  );
}

/** Bitta maktab: bosilsa ichida foydalanuvchilari ochiladi (faqat admin — shaxsiy ma'lumot). */
function SchoolItem({ school, onDelete }: { school: AdminSchool; onDelete: () => void }) {
  const t = useTranslations("admin.schools");
  const place = usePlace();
  const { role } = useAdminIdentity();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const expandable = canSeeUsers(role) && school.students > 0;
  const summary = (
    <span className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">
          {t("numbered", { number: school.number })}
          {school.name && ` · ${school.name}`}
        </span>
        <span className="text-muted block text-sm">{place(school)}</span>
      </span>
      <span className="shrink-0 text-sm sm:text-right">
        {school.students > 0 ? (
          <>
            <span className="block font-semibold">{t("users", { count: school.students })}</span>
            {school.teachers > 0 && (
              <span className="text-muted block text-xs">
                {t("teachers", { count: school.teachers })}
              </span>
            )}
          </>
        ) : (
          <span className="text-muted">{t("noUsers")}</span>
        )}
      </span>
    </span>
  );
  return (
    <li data-testid="school-item">
      <div className={cn("flex items-center gap-1 pr-2", expandable && "hover:bg-subtle")}>
        {expandable ? (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => setOpen((value) => !value)}
            className="focus-visible:ring-ring flex min-h-16 min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left focus-visible:ring-4 focus-visible:outline-none focus-visible:ring-inset"
          >
            <ChevronRight
              aria-hidden
              className={cn(
                "text-muted size-5 shrink-0 transition-transform motion-reduce:transition-none",
                open && "rotate-90",
              )}
            />
            {summary}
          </button>
        ) : (
          <div className="flex min-h-16 min-w-0 flex-1 items-center gap-3 py-3 pr-4 pl-12">
            {summary}
          </div>
        )}
        {canDelete(role) && school.students > 0 && (
          <span className="w-11 shrink-0 max-sm:hidden sm:w-10" aria-hidden />
        )}
        {canDelete(role) && school.students === 0 && (
          <Button
            variant="ghost"
            size="icon"
            className={cn(ADMIN_ICON_BUTTON, "hover:text-danger shrink-0")}
            aria-label={t("deleteLabel", { number: school.number })}
            onClick={onDelete}
          >
            <Trash2 className="size-5" aria-hidden />
          </Button>
        )}
      </div>
      {expandable && (
        <div id={panelId} hidden={!open} className="bg-subtle/50 border-border border-t">
          {open && <SchoolUsers school={school} />}
        </div>
      )}
    </li>
  );
}

/** Maktablar: tasdiqlash navbati, qidiruv, foydalanuvchilari bilan ro'yxat; qo'shish — oynada. */
export function SchoolsView() {
  const t = useTranslations("admin.schools");
  const tc = useTranslations("admin.common");
  const errorText = useAdminErrorText();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<Filter>(NO_FILTER);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<AdminSchool | null>(null);
  const update = (patch: Partial<Filter>) =>
    setFilter((current) => ({ ...current, page: 1, ...patch }));
  const [search, setSearch] = useDebouncedSearch(filter.search, (value) =>
    update({ search: value }),
  );
  const { data, error, isPending, refetch } = useQuery(
    adminSchoolQueries.list({
      page: filter.page,
      search: filter.search,
      region: filter.region ? Number(filter.region) : undefined,
      district: filter.district ? Number(filter.district) : undefined,
    }),
  );
  const filtered = Boolean(filter.search || filter.region);
  const remove = useMutation({
    mutationFn: (school: AdminSchool) => adminSchoolsApi.remove(school.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: adminSchoolQueries.root });
      setDeleting(null);
    },
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        action={
          <Button onClick={() => setAdding(true)}>
            <Plus className="size-4" aria-hidden />
            {t("addSchool")}
          </Button>
        }
      />
      <PendingQueue />
      <FilterBar
        active={[filter.region, filter.district].filter(Boolean).length}
        search={<FilterSearch value={search} onChange={setSearch} label={t("search")} />}
      >
        <PlaceFilters
          region={filter.region}
          district={filter.district}
          onChange={(region, district) => update({ region, district })}
        />
      </FilterBar>
      {error ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : isPending ? (
        <Skeleton className="h-40" />
      ) : data.count === 0 ? (
        <EmptyState
          icon={School}
          action={
            filtered ? (
              <Button variant="secondary" onClick={() => setFilter(NO_FILTER)}>
                {t("clearFilters")}
              </Button>
            ) : (
              <Button onClick={() => setAdding(true)}>{t("addSchool")}</Button>
            )
          }
        >
          {t(filtered ? "emptyFiltered" : "empty")}
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-muted text-sm" aria-live="polite">
            {t("count", { count: data.count })}
          </p>
          <ul
            className="border-border bg-surface divide-border divide-y overflow-hidden rounded-xl border"
            data-testid="schools-list"
          >
            {data.results.map((school) => (
              <SchoolItem
                key={school.id}
                school={school}
                onDelete={() => {
                  remove.reset();
                  setDeleting(school);
                }}
              />
            ))}
          </ul>
          <Pagination
            page={filter.page}
            pageSize={PAGE_SIZE}
            total={data.count}
            onPageChange={(page) => update({ page })}
          />
        </div>
      )}
      <Dialog open={adding} onOpenChange={setAdding} title={t("addSchool")}>
        {adding && <SchoolForms />}
      </Dialog>
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={t("deleteTitle")}
        description={deleting ? t("numbered", { number: deleting.number }) : ""}
        confirmLabel={tc("delete")}
        pending={remove.isPending}
        error={remove.isError ? errorText(remove.error) : undefined}
        onConfirm={() => deleting && remove.mutate(deleting)}
      />
    </div>
  );
}
