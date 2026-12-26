// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";

const identity = vi.hoisted(() => ({ role: "admin", email: "me@example.com" }));
const users = vi.hoisted(() => vi.fn());
const district = {
  code: 1,
  name: { uz: "Chilonzor" },
  region: { code: 2, name: { uz: "Toshkent" } },
};
const schools = [
  { id: "s1", number: 12, name: "", district, students: 1, teachers: 0 },
  { id: "s2", number: 13, name: "", district, students: 0, teachers: 0 },
];

vi.mock("../AdminRoleProvider", () => ({ useAdminIdentity: () => identity }));
vi.mock("@/lib/admin/api", () => ({ getAdminApi: () => ({ users }) }));
vi.mock("@/lib/schools/api", () => ({
  schoolQueries: { regions: () => ({ queryKey: ["regions"], queryFn: async () => [] }) },
}));
vi.mock("@/lib/admin/schools", () => ({
  adminSchoolsApi: {},
  adminSchoolQueries: {
    root: ["schools"],
    list: () => ({ queryKey: ["schools"], queryFn: async () => ({ count: 2, results: schools }) }),
    pending: () => ({ queryKey: ["pending"], queryFn: async () => [] }),
  },
}));

import { SchoolsView } from "./SchoolsView";

const t = uz.admin.schools;

beforeEach(() => {
  identity.role = "admin";
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  users.mockResolvedValue({
    count: 1,
    results: [
      {
        id: "u1",
        display_name: "Ali Valiyev",
        email: null,
        phone: "+998901234567",
        avatar_url: "",
        role: "student",
        grade: 7,
        school: { region: { uz: "" }, district: { uz: "" }, number: 12, class_letter: "A" },
        is_active: true,
        is_env_admin: false,
        date_joined: "2026-01-02T00:00:00Z",
        last_active_at: null,
      },
    ],
  });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

async function setup() {
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <QueryClientProvider client={new QueryClient()}>
        <SchoolsView />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
  return screen.findAllByTestId("school-item");
}

describe("SchoolsView", () => {
  it("maktab ochilganda foydalanuvchilari so'raladi va ko'rinadi", async () => {
    const [full, empty] = await setup();
    expect(users).not.toHaveBeenCalled();
    fireEvent.click(within(full).getByRole("button", { expanded: false }));
    const list = await screen.findByTestId("school-users");
    expect(users).toHaveBeenCalledWith({ school: "s1", sort: "active", page: 1 });
    expect(list.textContent).toContain("Ali Valiyev");
    expect(list.textContent).toContain("7-A sinf");
    expect(within(empty).getByText(t.noUsers)).toBeTruthy();
  });

  it("o'chirish tugmasi faqat foydalanuvchisi yo'q maktabda", async () => {
    const [full, empty] = await setup();
    const button = (row: HTMLElement, number: number) =>
      within(row).queryByRole("button", {
        name: t.deleteLabel.replace("{number}", String(number)),
      });
    expect(button(full, 12)).toBeNull();
    expect(button(empty, 13)).toBeTruthy();
  });

  it("muharrir faqat sonini ko'radi", async () => {
    identity.role = "editor";
    const [full] = await setup();
    expect(within(full).queryByRole("button")).toBeNull();
    expect(within(full).getByText("1 ta foydalanuvchi")).toBeTruthy();
  });
});
