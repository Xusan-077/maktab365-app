// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import type { UsersDashboard as Dashboard } from "@/lib/admin/types";
import uz from "@/lib/i18n/messages/uz.json";

const data: Dashboard = {
  days: 30,
  totals: { users: 4, blocked: 1, learners: 4, onboarded: 3, avg_daily_active: 1.5 },
  period: { signups: 2, active: 3 },
  previous: { signups: 1, active: 3 },
  daily: [
    { day: "2026-12-06", signups: 0, active: 1 },
    { day: "2026-12-07", signups: 2, active: 2 },
  ],
  by_role: [
    { role: "student", users: 3 },
    { role: "teacher", users: 1 },
  ],
  by_method: [{ method: "telegram", users: 2 }],
  by_feature: [{ feature: "reading", users: 1 }],
  by_frequency: [{ bucket: "2-3", users: 3 }],
  by_grade: [
    { grade: 7, users: 2 },
    { grade: null, users: 1 },
  ],
  by_region: [{ code: null, name: null, users: 4, active: 3 }],
  top_schools: [],
  top_users: [
    {
      id: "u1",
      display_name: "",
      email: null,
      phone: "+998901234567",
      avatar_url: "",
      role: "student",
      grade: 7,
      active_days: 5,
      xp: 40,
    },
  ],
};
const usersDashboard = vi.fn(async () => data);
vi.mock("@/lib/admin/api", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getAdminApi: () => ({ usersDashboard }),
}));

import { UsersDashboard } from "./UsersDashboard";

const t = uz.admin.usersDashboard;
afterEach(cleanup);

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="uz" messages={uz}>
        <UsersDashboard />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

describe("UsersDashboard", () => {
  it("ko'rsatkichlar: o'zgarish foizi va profil to'liqligi", async () => {
    setup();
    expect(within(await screen.findByTestId("kpi-signups")).getByText("+100%")).toBeTruthy();
    expect(within(screen.getByTestId("kpi-active")).getByText("0%")).toBeTruthy();
    expect(within(screen.getByTestId("kpi-onboarded")).getByText("75%")).toBeTruthy();
    expect(screen.getByText(t.schools.empty)).toBeTruthy();
    expect(screen.getByText(t.regions.none)).toBeTruthy();
  });

  it("emailsiz faol foydalanuvchi telefoni bilan chiqadi va ro'yxatga olib boradi", async () => {
    setup();
    const top = await screen.findByTestId("users-top");
    const link = within(top).getByRole("link");
    expect(link.textContent).toContain("+998901234567");
    expect(link.getAttribute("href")).toContain("/admin/users?q=%2B998901234567");
  });

  it("davr almashtirilsa yangi so'rov ketadi", async () => {
    setup();
    await screen.findByTestId("users-dashboard");
    fireEvent.click(screen.getByRole("button", { name: "7 kun" }));
    await waitFor(() => expect(usersDashboard).toHaveBeenCalledWith(7));
  });
});
