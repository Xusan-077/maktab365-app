// @vitest-environment jsdom
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import { mockAdminDeck } from "@/mocks/presentations";
import { stubDialog } from "../games/test-fixtures";

const api = vi.hoisted(() => ({ list: vi.fn() }));

vi.mock("@/lib/presentations/admin-api", () => ({
  PRESENTATIONS_PAGE_SIZE: 20,
  adminPresentationQueries: {
    list: (params: object) => ({
      queryKey: ["admin", "presentations", "list", params],
      queryFn: () => api.list(params),
    }),
  },
}));
vi.mock("@/lib/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { PresentationsView } from "./PresentationsView";

const t = uz.deckEditor;

function setup() {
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
});
afterEach(cleanup);

describe("PresentationsView", () => {
  it("ro'yxat: muharrirga havola, holat, kitob va mavzu", async () => {
    api.list.mockResolvedValue({ count: 1, results: [mockAdminDeck()] });
    setup();
    const link = await screen.findByRole("link", { name: /Kvadrat tenglama/ });
    expect(link.getAttribute("href")).toBe(`/admin/taqdimotlar/${mockAdminDeck().id}`);
    expect(link.textContent).toContain("9-sinf · Algebra · Kvadrat tenglama");
    expect(link.textContent).toContain(t.status.draft);
    expect(api.list).toHaveBeenCalledWith({});
  });

  it("qidiruv filtri so'rovga ketadi; bo'sh holat", async () => {
    api.list.mockResolvedValue({ count: 0, results: [] });
    setup();
    expect(await screen.findByText(t.list.empty)).toBeTruthy();
    fireEvent.change(screen.getByRole("searchbox", { name: t.list.search }), {
      target: { value: "parabola" },
    });
    await waitFor(() => expect(api.list).toHaveBeenLastCalledWith({ q: "parabola" }));
  });
});
