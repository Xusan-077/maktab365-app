"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, CircleCheck, ShieldCheck, Trash2, UserPlus, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/layout/PageHeader";
import { Avatar } from "@/components/layout/UserMenu";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { listItem, m } from "@/components/ui/motion";
import { Select, type SelectOption } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/hooks/useToast";
import { getAdminApi } from "@/lib/admin/api";
import { ADMIN_ROOT_KEY, adminQueries } from "@/lib/admin/queries";
import { PAGE_SIZE, type AdminUser, type UserListParams } from "@/lib/admin/types";
import { userContact, userLabel } from "@/lib/admin/user-label";
import {
  parseUserParams,
  serializeUserParams,
  USER_ROLES,
  USER_SORTS,
  USER_STATUSES,
  withUserFilter,
} from "@/lib/admin/user-params";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { usePathname, useRouter } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { FilterBar, FilterSearch } from "@/components/admin/FilterBar";
import { formatDate } from "@/lib/utils/format-date";
import type { LocalizedText } from "@/types/i18n";
import { useAdminIdentity } from "./AdminRoleProvider";
import { ConfirmDialog } from "./ConfirmDialog";
import { LastActive } from "./LastActive";
import { Pagination } from "./Pagination";
import { QueryError } from "./QueryError";
import { CreateUserDialog, RoleDialog } from "./UserDialogs";
import { useAdminErrorText } from "./useAdminErrorText";
import { useDebouncedSearch } from "./useDebouncedSearch";
import { ADMIN_ICON_BUTTON } from "./icon-button";
import { TABLE_HEAD, TableFrame } from "@/components/admin/TableFrame";

const ALL = "all";
const COLUMNS = ["user", "role", "place", "lastActive", "joined", "status"] as const;
/** Tor ekranda ikkinchi darajali ustunlar yashirinadi (telefonda hammasi ism ostida). */
const COLUMN_HIDDEN: Record<(typeof COLUMNS)[number], string> = {
  user: "",
  role: "max-sm:hidden",
  place: "max-xl:hidden",
  lastActive: "max-sm:hidden",
  joined: "max-lg:hidden",
  status: "max-sm:hidden",
};
type Dialog =
  | { kind: "create" }
  | { kind: "role"; user: AdminUser }
  | { kind: "block"; user: AdminUser }
  | { kind: "delete"; user: AdminUser }
  | null;

function Filters({
  params,
  update,
}: {
  params: UserListParams;
  update: (patch: Partial<UserListParams>) => void;
}) {
  const t = useTranslations("admin.users");
  const tr = useTranslations("admin.roles");
  const [search, setSearch] = useDebouncedSearch(params.search, (value) =>
    update({ search: value }),
  );
  const roleOptions: SelectOption[] = [
    { value: ALL, label: t("filters.allRoles") },
    ...USER_ROLES.map((role) => ({ value: role, label: tr(role) })),
  ];
  const statusOptions: SelectOption[] = [
    { value: ALL, label: t("filters.allStatuses") },
    ...USER_STATUSES.map((status) => ({ value: status, label: t(`status.${status}`) })),
  ];

  return (
    <FilterBar
      active={[params.role, params.status].filter(Boolean).length}
      search={<FilterSearch value={search} onChange={setSearch} label={t("search")} />}
    >
      <Select
        aria-label={t("filters.role")}
        value={params.role ?? ALL}
        options={roleOptions}
        searchable={false}
        onChange={(value) => update({ role: USER_ROLES.find((role) => role === value) })}
      />
      <Select
        aria-label={t("filters.status")}
        value={params.status ?? ALL}
        options={statusOptions}
        searchable={false}
        onChange={(value) => update({ status: USER_STATUSES.find((status) => status === value) })}
      />
      <Select
        aria-label={t("sort.label")}
        value={params.sort ?? "newest"}
        options={USER_SORTS.map((sort) => ({ value: sort, label: t(`sort.${sort}`) }))}
        searchable={false}
        onChange={(value) => update({ sort: USER_SORTS.find((sort) => sort === value) })}
      />
    </FilterBar>
  );
}

/** O'qish joyi: «7-A sinf» va ostida «12-maktab, Chilonzor tumani» (bori ko'rsatiladi). */
function Place({ user }: { user: AdminUser }) {
  const t = useTranslations("admin.users.place");
  const locale = useLocale() as Locale;
  const { grade, school } = user;
  const letter = school?.class_letter && school.class_letter !== "other" ? school.class_letter : "";
  const where = school && [
    school.number ? t("school", { number: school.number }) : "",
    getLocalized(school.district as LocalizedText, locale),
  ];
  if (!grade && !where) return <span className="text-muted">—</span>;
  return (
    <div className="flex min-w-0 flex-col">
      {grade && (
        <span>
          {letter ? t("gradeLetter", { grade: `${grade}-${letter}` }) : t("grade", { grade })}
        </span>
      )}
      {where && (
        <span className="text-muted truncate text-xs">{where.filter(Boolean).join(", ")}</span>
      )}
    </div>
  );
}

function UserRow({
  user,
  index,
  isSelf,
  onDialog,
}: {
  user: AdminUser;
  index: number;
  isSelf: boolean;
  onDialog: (dialog: Dialog) => void;
}) {
  const t = useTranslations("admin.users");
  const tr = useTranslations("admin.roles");
  const locale = useLocale() as Locale;
  const label = userLabel(user, t("unnamed"));
  const envProtected = user.is_env_admin;
  const lockedReason = envProtected ? t("protected.env") : isSelf ? t("protected.self") : undefined;

  return (
    <m.tr
      variants={listItem}
      initial="hidden"
      animate="show"
      custom={index}
      data-testid="user-row"
      className={cn(!user.is_active && "bg-subtle/50")}
    >
      <td className="px-4 py-3">
        <div className="flex min-w-0 items-start gap-3 sm:items-center">
          <Avatar name={label} image={user.avatar_url} className="shrink-0" />
          <div className="flex min-w-0 flex-col">
            <span className="font-medium break-words sm:max-w-64 sm:truncate">{label}</span>
            <span className="text-muted text-xs break-all sm:max-w-64 sm:truncate">
              {userContact(user)}
            </span>
            <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:hidden">
              <span>{tr(user.role)}</span>
              {envProtected && <Badge variant="accent">{t("envBadge")}</Badge>}
              {isSelf && !envProtected && <Badge variant="neutral">{t("selfBadge")}</Badge>}
              <Badge variant={user.is_active ? "success" : "danger"}>
                {t(user.is_active ? "status.active" : "status.blocked")}
              </Badge>
              <span className="text-muted">
                <LastActive value={user.last_active_at} />
              </span>
            </span>
          </div>
        </div>
      </td>
      <td className="px-4 py-3 max-sm:hidden">
        <div className="flex flex-wrap items-center gap-1.5">
          <span>{tr(user.role)}</span>
          {envProtected && <Badge variant="accent">{t("envBadge")}</Badge>}
          {isSelf && !envProtected && <Badge variant="neutral">{t("selfBadge")}</Badge>}
        </div>
      </td>
      <td className="max-w-56 px-4 py-3 max-xl:hidden">
        <Place user={user} />
      </td>
      <td className="text-muted px-4 py-3 whitespace-nowrap max-sm:hidden">
        <LastActive value={user.last_active_at} />
      </td>
      <td className="text-muted px-4 py-3 whitespace-nowrap max-lg:hidden">
        {formatDate(user.date_joined, locale, "date")}
      </td>
      <td className="px-4 py-3 max-sm:hidden">
        <Badge variant={user.is_active ? "success" : "danger"}>
          {t(user.is_active ? "status.active" : "status.blocked")}
        </Badge>
      </td>
      <td className="py-2 pr-2 pl-0 sm:px-4">
        <div className="flex justify-end gap-0.5">
          <Button
            variant="ghost"
            size="icon"
            className={ADMIN_ICON_BUTTON}
            disabled={Boolean(lockedReason)}
            title={lockedReason ?? t("actions.role")}
            aria-label={t("actions.roleFor", { name: label })}
            onClick={() => onDialog({ kind: "role", user })}
          >
            <ShieldCheck className="size-5" aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className={ADMIN_ICON_BUTTON}
            disabled={Boolean(lockedReason)}
            title={lockedReason ?? t(user.is_active ? "actions.block" : "actions.unblock")}
            aria-label={t(user.is_active ? "actions.blockFor" : "actions.unblockFor", {
              name: label,
            })}
            onClick={() => onDialog({ kind: "block", user })}
          >
            {user.is_active ? (
              <Ban className="size-5" aria-hidden />
            ) : (
              <CircleCheck className="size-5" aria-hidden />
            )}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className={cn(ADMIN_ICON_BUTTON, "hover:text-danger")}
            disabled={Boolean(lockedReason)}
            title={lockedReason ?? t("actions.delete")}
            aria-label={t("actions.deleteFor", { name: label })}
            onClick={() => onDialog({ kind: "delete", user })}
          >
            <Trash2 className="size-5" aria-hidden />
          </Button>
        </div>
      </td>
    </m.tr>
  );
}

/** Foydalanuvchilar: qidiruv, filtr, qo'shish, rol, bloklash, o'chirish (har amal tasdiqlanadi). */
export function UsersView({ nav }: { nav?: ReactNode }) {
  const t = useTranslations("admin.users");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { email: myEmail } = useAdminIdentity();
  const errorText = useAdminErrorText();
  const params = useMemo(() => parseUserParams(searchParams), [searchParams]);
  const { data, error, isPending, refetch } = useQuery(adminQueries.users(params));
  const [dialog, setDialog] = useState<Dialog>(null);

  const navigate = (next: UserListParams) => {
    const query = serializeUserParams(next);
    router.replace(query ? `${pathname}?${query}` : pathname);
  };
  const update = (patch: Partial<UserListParams>) => navigate(withUserFilter(params, patch));
  const filtered = Boolean(params.search || params.role || params.status);

  const done = async (message: string) => {
    await queryClient.invalidateQueries({ queryKey: ADMIN_ROOT_KEY });
    toast({ variant: "success", title: message });
    setDialog(null);
  };
  const toggleBlock = useMutation({
    mutationFn: (user: AdminUser) =>
      getAdminApi().updateUser(user.id, { is_active: !user.is_active }),
    onSuccess: (saved) => done(t(saved.is_active ? "toast.unblocked" : "toast.blocked")),
  });
  const remove = useMutation({
    mutationFn: (user: AdminUser) => getAdminApi().deleteUser(user.id),
    onSuccess: () => done(t("toast.deleted")),
  });

  const openDialog = (next: Dialog) => {
    toggleBlock.reset();
    remove.reset();
    setDialog(next);
  };
  const blockTarget = dialog?.kind === "block" ? dialog.user : null;
  const deleteTarget = dialog?.kind === "delete" ? dialog.user : null;

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("description")}
        action={
          <Button onClick={() => openDialog({ kind: "create" })}>
            <UserPlus className="size-4" aria-hidden />
            {t("new")}
          </Button>
        }
      />
      {nav}
      <Filters params={params} update={update} />

      {error ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : isPending ? (
        <div role="status" aria-label={t("loading")} className="flex flex-col gap-2">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
      ) : data.results.length === 0 ? (
        <EmptyState
          icon={Users}
          action={
            filtered ? (
              <Button variant="secondary" onClick={() => navigate({ sort: params.sort })}>
                {t("clearFilters")}
              </Button>
            ) : (
              <Button onClick={() => openDialog({ kind: "create" })}>{t("new")}</Button>
            )
          }
        >
          {filtered ? t("emptyFiltered") : t("empty")}
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-muted text-sm" aria-live="polite">
            {t("count", { count: data.count })}
          </p>
          <TableFrame>
            <table className="w-full text-sm sm:min-w-[44rem]">
              <caption className="sr-only">{t("title")}</caption>
              <thead className={TABLE_HEAD}>
                <tr>
                  {COLUMNS.map((column) => (
                    <th
                      key={column}
                      scope="col"
                      className={cn("px-4 py-2.5 text-left font-medium", COLUMN_HIDDEN[column])}
                    >
                      {t(`columns.${column}`)}
                    </th>
                  ))}
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">
                    {t("columns.actions")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {data.results.map((user, index) => (
                  <UserRow
                    key={user.id}
                    user={user}
                    index={index}
                    isSelf={
                      Boolean(myEmail) && user.email?.toLowerCase() === myEmail?.toLowerCase()
                    }
                    onDialog={openDialog}
                  />
                ))}
              </tbody>
            </table>
          </TableFrame>
          <Pagination
            page={params.page ?? 1}
            pageSize={PAGE_SIZE}
            total={data.count}
            onPageChange={(page) => navigate({ ...params, page })}
          />
        </div>
      )}

      <CreateUserDialog
        open={dialog?.kind === "create"}
        onOpenChange={(open) => !open && setDialog(null)}
      />
      <RoleDialog
        user={dialog?.kind === "role" ? dialog.user : null}
        onClose={() => setDialog(null)}
      />
      <ConfirmDialog
        open={blockTarget !== null}
        onOpenChange={(open) => !open && setDialog(null)}
        title={t(blockTarget?.is_active === false ? "unblockDialog.title" : "blockDialog.title")}
        description={t(
          blockTarget?.is_active === false
            ? "unblockDialog.description"
            : "blockDialog.description",
          { name: blockTarget ? userLabel(blockTarget, t("unnamed")) : "" },
        )}
        confirmLabel={t(blockTarget?.is_active === false ? "actions.unblock" : "actions.block")}
        pending={toggleBlock.isPending}
        error={toggleBlock.isError ? errorText(toggleBlock.error) : undefined}
        onConfirm={() => blockTarget && toggleBlock.mutate(blockTarget)}
      />
      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDialog(null)}
        title={t("deleteDialog.title")}
        description={t("deleteDialog.description", {
          name: deleteTarget ? userLabel(deleteTarget, t("unnamed")) : "",
        })}
        confirmLabel={t("actions.delete")}
        pending={remove.isPending}
        error={remove.isError ? errorText(remove.error) : undefined}
        onConfirm={() => deleteTarget && remove.mutate(deleteTarget)}
      />
    </>
  );
}
