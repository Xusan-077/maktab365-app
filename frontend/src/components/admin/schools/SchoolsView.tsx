"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { School, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/hooks/useToast";
import { canDelete } from "@/lib/admin/permissions";
import {
  adminSchoolQueries,
  adminSchoolsApi,
  type AdminSchool,
  type PendingSchool,
} from "@/lib/admin/schools";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { useAdminIdentity } from "../AdminRoleProvider";
import { ConfirmDialog } from "../ConfirmDialog";
import { Pagination } from "../Pagination";
import { QueryError } from "../QueryError";
import { TABLE_HEAD, TableFrame } from "../TableFrame";
import { useAdminErrorText } from "../useAdminErrorText";
import { SchoolForms } from "./SchoolForms";

const PAGE_SIZE = 20;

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
  if (!data?.length) return <p className="text-muted text-sm">{t("noPending")}</p>;
  return (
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
  );
}

/** Maktablar: tasdiqlash navbati, qo'shish, import va ro'yxat. */
export function SchoolsView() {
  const t = useTranslations("admin.schools");
  const tc = useTranslations("admin.common");
  const place = usePlace();
  const { role } = useAdminIdentity();
  const errorText = useAdminErrorText();
  const queryClient = useQueryClient();
  const [region, setRegion] = useState("");
  const [district, setDistrict] = useState("");
  const [page, setPage] = useState(1);
  const [deleting, setDeleting] = useState<AdminSchool | null>(null);
  const { data, error, isPending, refetch } = useQuery(
    adminSchoolQueries.list(page, district ? Number(district) : undefined),
  );
  const remove = useMutation({
    mutationFn: (school: AdminSchool) => adminSchoolsApi.remove(school.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: adminSchoolQueries.root });
      setDeleting(null);
    },
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("title")} description={t("description")} />
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{t("pending")}</h2>
        <PendingQueue />
      </section>
      <SchoolForms
        region={region}
        district={district}
        onDistrict={(nextRegion, nextDistrict) => {
          setRegion(nextRegion);
          setDistrict(nextDistrict);
          setPage(1);
        }}
      />
      {error ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : isPending ? (
        <Skeleton className="h-40" />
      ) : data.count === 0 ? (
        <EmptyState icon={School}>{t("empty")}</EmptyState>
      ) : (
        <>
          <TableFrame>
            <table className="w-full text-sm" data-testid="schools-table">
              <caption className="sr-only">{t("title")}</caption>
              <thead className={TABLE_HEAD}>
                <tr>
                  <th scope="col" className="px-4 py-2.5 text-left font-medium">
                    {t("school")}
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-left font-medium">
                    {t("usersColumn")}
                  </th>
                  <th scope="col" className="px-4 py-2.5">
                    <span className="sr-only">{tc("delete")}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {data.results.map((school) => (
                  <tr key={school.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium">
                        {t("numbered", { number: school.number })}
                        {school.name && ` · ${school.name}`}
                      </p>
                      <p className="text-muted text-xs">{place(school)}</p>
                    </td>
                    <td className="px-4 py-3 tabular-nums">{school.students}</td>
                    <td className="px-4 py-3 text-right">
                      {canDelete(role) && (
                        <Button
                          variant="ghost"
                          aria-label={t("deleteLabel", { number: school.number })}
                          onClick={() => {
                            remove.reset();
                            setDeleting(school);
                          }}
                        >
                          <Trash2 className="size-4" aria-hidden />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableFrame>
          <Pagination page={page} pageSize={PAGE_SIZE} total={data.count} onPageChange={setPage} />
        </>
      )}
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={t("deleteTitle")}
        description={deleting ? `${t("numbered", { number: deleting.number })}` : ""}
        confirmLabel={tc("delete")}
        pending={remove.isPending}
        error={remove.isError ? errorText(remove.error) : undefined}
        onConfirm={() => deleting && remove.mutate(deleting)}
      />
    </div>
  );
}
