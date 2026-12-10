// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import type { StaffIdentity } from "@/lib/admin/server";
import type { DeckAdmin } from "@/lib/template-decks/types";
import { AdminRoleProvider } from "../AdminRoleProvider";

const list = vi.fn();
const download = vi.fn();
const remove = vi.fn();

const pptxDeck = {
  id: "d1",
  topic: "Okeanlar",
  subject: "geografiya",
  subject_title: { uz: "Geografiya" },
  grade: 9,
  source: "json",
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
  getTemplateDecksAdminApi: () => ({ list, download, remove }),
}));
vi.mock("@/lib/admin/api", () => ({ getAdminApi: () => ({ subjects: async () => [] }) }));
vi.mock("@/hooks/useToast", () => ({ useToast: () => ({ toast: vi.fn() }) }));

import type { DeckListParams } from "@/lib/admin/deck-list";
import { DeckList } from "./DeckList";

const t = uz.templateDecks.admin.add.list;
const tr = uz.templateDecks.admin.row;
const tf = uz.templateDecks.admin.filters;

beforeAll(() => {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  Element.prototype.scrollIntoView = function scrollIntoView() {};
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close() {
    this.open = false;
  };
});
afterEach(() => {
  cleanup();
  list.mockReset();
  remove.mockReset();
});

/** Qatorning «⋯» menyusini ochib, bandlar nomini qaytaradi. */
function openMenu(rows: HTMLElement): string[] {
  fireEvent.click(within(rows).getByTestId("deck-more"));
  return within(rows)
    .getAllByRole("menuitem")
    .map((item) => item.textContent ?? "");
}
const pick = (rows: HTMLElement, name: string) =>
  fireEvent.click(within(rows).getByRole("menuitem", { name }));

function setup(onEdit = vi.fn(), params: DeckListParams = {}, deck: DeckAdmin = pptxDeck) {
  list.mockResolvedValue({ count: 1, results: [deck] });
  const onParamsChange = vi.fn();
  const onPreview = vi.fn();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="uz" messages={uz}>
        <AdminRoleProvider identity={{ role: "admin" } as unknown as StaffIdentity}>
          <DeckList
            params={params}
            onParamsChange={onParamsChange}
            editingId={null}
            onEdit={onEdit}
            onPreview={onPreview}
          />
        </AdminRoleProvider>
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
  return { onEdit, onParamsChange, onPreview };
}

describe("DeckList — shablon va PDF taqdimotlar", () => {
  it("PPTX taqdimoti: tahrirlash modalni ochadi, PPTX yuklab olinadi", async () => {
    const { onEdit, onPreview } = setup();
    const rows = await screen.findByTestId("deck-list");
    expect(within(rows).getAllByText("PPTX").length).toBeGreaterThan(0);
    fireEvent.click(within(rows).getByRole("button", { name: t.edit }));
    expect(onEdit).toHaveBeenCalledWith(pptxDeck);
    // Qolgan barcha amallar «⋯» menyusida.
    expect(openMenu(rows)).toEqual([
      tr.view,
      tr.downloadPdfLabel,
      tr.downloadPptxLabel,
      t.unpublish,
      t.delete,
    ]);
    pick(rows, tr.view);
    expect(onPreview).toHaveBeenCalledWith(pptxDeck);
    download.mockResolvedValue({ url: "https://cdn.test/a.pptx", filename: "a.pptx" });
    openMenu(rows);
    pick(rows, tr.downloadPptxLabel);
    await waitFor(() => expect(download).toHaveBeenCalledWith("d1", "pptx"));
    expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1 }));
  });

  it("PDF taqdimotida ham xuddi shu amallar (PPTX'siz)", async () => {
    const pdfDeck = {
      ...pptxDeck,
      id: "d2",
      source: "pdf",
      pptx_template: null,
      pptx_url: null,
    } as DeckAdmin;
    const { onEdit } = setup(vi.fn(), {}, pdfDeck);
    const rows = await screen.findByTestId("deck-list");
    const items = openMenu(rows);
    expect(items).toContain(tr.view);
    expect(items).toContain(tr.downloadPdfLabel);
    expect(items).not.toContain(tr.downloadPptxLabel);
    fireEvent.click(within(rows).getByRole("button", { name: t.edit }));
    expect(onEdit).toHaveBeenCalled();
  });

  it("o'chirish menyudan ham tasdiqlash so'raydi", async () => {
    setup();
    const rows = await screen.findByTestId("deck-list");
    openMenu(rows);
    pick(rows, t.delete);
    expect(remove).not.toHaveBeenCalled();
    const confirm = screen.getByText(t.deleteTitle).closest("dialog")!;
    remove.mockResolvedValue(undefined);
    fireEvent.click(within(confirm).getByRole("button", { name: t.delete }));
    await waitFor(() => expect(remove).toHaveBeenCalledWith("d1"));
  });

  it("filtrlar API so'roviga va URL'ga o'tadi, «tozalash» hammasini olib tashlaydi", async () => {
    const { onParamsChange } = setup(vi.fn(), { kind: "pptx", grade: 9, page: 2 });
    await screen.findByTestId("deck-list");
    expect(list).toHaveBeenLastCalledWith(
      expect.objectContaining({ source: "json", grade: 9, page: 2 }),
    );
    expect(screen.getByTestId("deck-found").textContent).toBe(tf.found.replace("{count}", "1"));
    fireEvent.click(screen.getByRole("button", { name: tf.reset }));
    expect(onParamsChange).toHaveBeenLastCalledWith({});
  });
});
