"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Avatar } from "@/components/layout/UserMenu";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { adminQueries } from "@/lib/admin/queries";
import { ADMIN_ROUTES } from "@/lib/admin/routes";
import type { AdminSchool } from "@/lib/admin/schools";
import { PAGE_SIZE, type AdminUser } from "@/lib/admin/types";
import { userContact, userLabel } from "@/lib/admin/user-label";
import { serializeUserParams } from "@/lib/admin/user-params";
import { Link } from "@/lib/i18n/navigation";
import { LastActive } from "../LastActive";
import { Pagination } from "../Pagination";
import { QueryError } from "../QueryError";

/** Foydalanuvchi: bosilsa «Foydalanuvchilar» ro'yxatida topiladi. */
function UserItem({ user }: { user: AdminUser }) {
  const t = useTranslations("admin.users");
  const tr = useTranslations("admin.roles");
  const label = userLabel(user, t("unnamed"));
  const letter = user.school?.class_letter;
  const grade =
    user.grade &&
    (letter && letter !== "other"
      ? t("place.gradeLetter", { grade: `${user.grade}-${letter}` })
      : t("place.grade", { grade: user.grade }));
  const search = user.email || user.phone || user.display_name;
  return (
    <li>
      <Link
        href={`${ADMIN_ROUTES.users}?${serializeUserParams({ search })}`}
        className="hover:bg-subtle focus-visible:ring-ring flex min-h-14 items-center gap-3 rounded-lg px-2 py-2 focus-visible:ring-4 focus-visible:outline-none"
      >
        <Avatar name={label} image={user.avatar_url} className="shrink-0" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-medium">{label}</span>
          <span className="text-muted truncate text-xs">{userContact(user)}</span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-0.5 text-sm">
          <span className="flex items-center gap-1.5">
            {!user.is_active && <Badge variant="danger">{t("status.blocked")}</Badge>}
            {user.role === "student" && grade ? grade : tr(user.role)}
          </span>
          <span className="text-muted text-xs">
            <LastActive value={user.last_active_at} />
          </span>
        </span>
      </Link>
    </li>
  );
}

/** Maktabning foydalanuvchilari: oxirgi faollar oldin. */
export function SchoolUsers({ school }: { school: AdminSchool }) {
  const t = useTranslations("admin.users");
  const [page, setPage] = useState(1);
  const { data, error, isPending, refetch } = useQuery(
    adminQueries.users({ school: school.id, sort: "active", page }),
  );
  if (error) return <QueryError error={error} onRetry={() => void refetch()} />;
  if (isPending) {
    return (
      <div role="status" aria-label={t("loading")} className="p-4">
        <Skeleton className="h-14" />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3 p-2 sm:pr-4 sm:pl-10">
      <ul className="grid gap-x-6 xl:grid-cols-2" data-testid="school-users">
        {data.results.map((user) => (
          <UserItem key={user.id} user={user} />
        ))}
      </ul>
      <Pagination page={page} pageSize={PAGE_SIZE} total={data.count} onPageChange={setPage} />
    </div>
  );
}
