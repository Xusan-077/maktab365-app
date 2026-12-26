"use client";

import { BarChart3, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { SectionTabs } from "@/components/admin/SectionTabs";
import { USERS_ANALYTICS_QUERY, usersAdminSection } from "@/lib/admin/user-params";
import { UsersDashboard } from "./UsersDashboard";
import { UsersView } from "./UsersView";

/** `/admin/users`: ro'yxat (standart) va «Analitika» (`?bolim=analitika`). */
export function UsersAdminView() {
  const t = useTranslations("admin.nav");
  const section = usersAdminSection(useSearchParams());
  const nav = (
    <SectionTabs
      label={t("users")}
      current={section}
      testIdPrefix="users-tab"
      tabs={[
        { id: "list", icon: Users, label: t("sections.usersList"), query: "" },
        {
          id: "analytics",
          icon: BarChart3,
          label: t("sections.usersAnalytics"),
          query: USERS_ANALYTICS_QUERY,
        },
      ]}
    />
  );
  return section === "analytics" ? <UsersDashboard nav={nav} /> : <UsersView nav={nav} />;
}
