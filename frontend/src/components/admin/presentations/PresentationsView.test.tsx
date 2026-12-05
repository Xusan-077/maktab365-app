// @vitest-environment jsdom
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import { mockAdminDeck } from "@/mocks/presentations";
import { stubDialog } from "../games/test-fixtures";

const api = vi.hoisted(() => ({ list: vi.fn(), subjects: vi.fn() }));
const nav = vi.hoisted(() => ({ query: "", replace: vi.fn() }));

vi.mock("@/lib/presentations/admin-api", () => ({
  PRESENTATIONS_PAGE_SIZE: 20,
  adminPresentationQueries: {
    list: (params: object) => ({
      queryKey: ["admin", "presentations", "list", params],
      queryFn: () => api.list(params),
    }),
  },
}));
vi.mock("@/lib/admin/queries", () => ({
  adminQueries: {
    subjects: () => ({ queryKey: ["admin", "subjects"], queryFn: () => api.subjects() }),
  },
}));
vi.mock("./NewPresentationDialog", () => ({
  NewPresentationDialog: ({ returnTo }: { returnTo: string }) => (
    <div data-testid="new-presentation-dialog">{returnTo}</div>
  ),
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(nav.query),
}));
vi.mock("@/lib/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
  usePathname: () => "/admin/taqdimotlar",
  useRouter: () => ({ replace: nav.replace, push: vi.fn() }),
}));

import { PresentationsView } from "./PresentationsView";

const t = uz.deckEditor;

function setup(query = "") {
  nav.query = query;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <QueryClientProvider client={client}>
        <PresentationsView />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  stubDialog();
  api.subjects.mockResolvedValue([
    { slug: "algebra", title: { uz: "Algebra" }, grades: [7, 8, 9] },
    { slug: "tarix", title: { uz: "Tarix" }, grades: [5, 6] },
  ]);
});
afterEach(cleanup);

describe("PresentationsView", () => {
  it("ro'yxat: muharrirga havola (qaytish bilan), holat, kitob va mavzu", async () => {
    api.list.mockResolvedValue({ count: 1, results: [mockAdminDeck()] });
    setup();
    const link = await screen.findByRole("link", { name: /Kvadrat tenglama/ });
    expect(link.getAttribute("href")).toBe(
      `/admin/taqdimotlar/${mockAdminDeck().id}?qaytish=%2Fadmin%2Ftaqdimotlar`,
    );
    expect(link.textContent).toContain("9-sinf · Algebra · Kvadrat tenglama");
    expect(link.textContent).toContain(t.status.draft);
    expect(api.list).toHaveBeenCalledWith({});
  });

  it("URL filtrlari so'rovga ketadi; qidiruv URL'ga yoziladi", async () => {
    api.list.mockResolvedValue({ count: 0, results: [] });
    setup("sinf=9&fan=algebra&holat=qoralama");
    expect(await screen.findByText(t.list.emptyFiltered)).toBeTruthy();
    expect(api.list).toHaveBeenCalledWith({ grade: 9, book_subject: "algebra", status: "draft" });
    fireEvent.change(screen.getByRole("searchbox", { name: t.list.search }), {
      target: { value: "parabola" },
    });
    await waitFor(() =>
      expect(nav.replace).toHaveBeenLastCalledWith(
        "/admin/taqdimotlar?q=parabola&sinf=9&fan=algebra&holat=qoralama",
      ),
    );
  });

  it("sinf tanlansa sahifa tushadi; tozalash hammasini olib tashlaydi", async () => {
    api.list.mockResolvedValue({ count: 0, results: [] });
    setup("tema=math&sahifa=3");
    await screen.findByText(t.list.emptyFiltered);
    fireEvent.click(screen.getByRole("button", { name: "7" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/admin/taqdimotlar?sinf=7&tema=math");
    fireEvent.click(screen.getAllByRole("button", { name: t.list.clear })[0]!);
    expect(nav.replace).toHaveBeenLastCalledWith("/admin/taqdimotlar");
  });

  it("bo'sh ro'yxat: «Yangi taqdimot» mavzu tanlash oynasini ochadi", async () => {
    api.list.mockResolvedValue({ count: 0, results: [] });
    setup("sinf=5");
    await screen.findByText(t.list.emptyFiltered);
    fireEvent.click(screen.getByTestId("presentation-create"));
    expect(screen.getByTestId("new-presentation-dialog").textContent).toBe(
      "/admin/taqdimotlar?sinf=5",
    );
  });
});
