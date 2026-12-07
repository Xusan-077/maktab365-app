// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import type { StaffIdentity } from "@/lib/admin/server";
import type { DeckAdmin } from "@/lib/template-decks/types";
import { AdminRoleProvider } from "../AdminRoleProvider";

const list = vi.fn();

const pptxDeck = {
  id: "d1",
  topic: "Okeanlar",
  subject: "geografiya",
  subject_title: { uz: "Geografiya" },
  grade: 9,
  source: "json",
  template_id: "",
  pptx_template: "t1",
  status: "published",
  slide_count: 13,
  pdf_url: "https://cdn.test/d1.pdf",
  pptx_url: "https://cdn.test/d1.pptx",
  render_status: "ready",
  render_error: "",
  chapter: null,
  updated_at: "2026-12-06T20:00:00Z",
} as unknown as DeckAdmin;

vi.mock("@/lib/template-decks/admin-api", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getTemplateDecksAdminApi: () => ({ list }),
}));
vi.mock("@/hooks/useToast", () => ({ useToast: () => ({ toast: vi.fn() }) }));

import { DeckList } from "./DeckList";

const t = uz.templateDecks.admin.add.list;

beforeAll(() => {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  Element.prototype.scrollIntoView = function scrollIntoView() {};
});
afterEach(() => {
  cleanup();
  list.mockReset();
});

function setup(onEdit = vi.fn()) {
  list.mockResolvedValue({ count: 1, results: [pptxDeck] });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="uz" messages={uz}>
        <AdminRoleProvider identity={{ role: "admin" } as unknown as StaffIdentity}>
          <DeckList editingId={null} onEdit={onEdit} />
        </AdminRoleProvider>
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
  return onEdit;
}

describe("DeckList — shablon va PDF taqdimotlar", () => {
  it("PPTX taqdimoti: tahrirlash modalni ochadi, PPTX yuklab olinadi", async () => {
    const onEdit = setup();
    const rows = await screen.findByTestId("deck-list");
    expect(within(rows).getByText("PPTX")).toBeTruthy();
    fireEvent.click(within(rows).getByRole("button", { name: t.edit }));
    expect(onEdit).toHaveBeenCalledWith(pptxDeck);
    expect(within(rows).getByRole("link", { name: t.downloadPptx })).toBeTruthy();
    expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1 }));
  });
});
