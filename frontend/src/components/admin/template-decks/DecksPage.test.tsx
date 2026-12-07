// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import type { DeckAdmin } from "@/lib/template-decks/types";

const deck = {
  id: "d1",
  topic: "Okeanlar",
  subject: "geografiya",
  grade: 9,
  source: "pdf",
  status: "published",
  slide_count: 12,
  pdf_url: "https://cdn.test/d1.pdf",
  chapter: {
    id: "c1",
    title: "Okeanlar",
    book_id: "b1",
    book_title: { uz: "Geografiya 9" },
    grade: 9,
  },
} as unknown as DeckAdmin;

const pptxDeck = {
  ...deck,
  id: "p1",
  source: "json",
  pptx_template: "t1",
  slide_count: 13,
  pdf_url: "https://cdn.test/p1.pdf",
  pptx_url: "https://cdn.test/p1.pptx",
  render_status: "ready",
  deck_slides: [{ type: "title", title: "Okeanlar" }],
} as unknown as DeckAdmin;
const update = vi.fn(async () => pptxDeck);

const book = {
  id: "b2",
  title: { uz: "Geografiya 7" },
  cover_url: null,
  chapters: [
    { id: "c7", title: "Materiklar", page: 5, children: [] },
    { id: "c8", title: "Okeanlar", page: 9, children: [] },
  ],
};
const deckList = vi.fn(async () => ({
  count: 1,
  results: [{ id: "other", chapter: { id: "c8" } }],
}));

vi.mock("@/lib/admin/api", () => ({
  getAdminApi: () => ({
    subjects: async () => [],
    pdfBooks: async () => ({ count: 1, results: [book] }),
    pdfBook: async () => book,
  }),
}));
vi.mock("@/lib/template-decks/admin-api", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getTemplateDecksAdminApi: () => ({ list: deckList, listTemplates: async () => [], update }),
}));
vi.mock("@/hooks/useToast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("./DeckList", () => ({
  DeckList: ({ onEdit }: { onEdit: (deck: DeckAdmin) => void }) => (
    <>
      <button type="button" onClick={() => onEdit(deck)}>
        edit-d1
      </button>
      <button type="button" onClick={() => onEdit(pptxDeck)}>
        edit-p1
      </button>
    </>
  ),
}));

import { DecksPage } from "./DecksPage";

const t = uz.templateDecks.admin;

beforeAll(() => {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute("open");
  };
});
afterEach(cleanup);

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="uz" messages={uz}>
        <DecksPage />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

/** Taqdimot modali (sahifada tasdiqlash dialogi ham bor). */
const dialog = () =>
  screen
    .getAllByRole("dialog", { hidden: true })
    .find((item) => !item.textContent?.includes(t.decks.discardTitle))!;

describe("DecksPage", () => {
  it("«Taqdimot qo'shish» → tur tanlash → forma; tur almashtiriladi", () => {
    setup();
    fireEvent.click(screen.getByTestId("deck-add"));
    expect(within(dialog()).getByText(t.decks.typeTitle)).toBeTruthy();

    fireEvent.click(screen.getByTestId("deck-type-pdf"));
    expect(within(dialog()).getByText(t.add.form.pdfChoose)).toBeTruthy();
    expect(screen.queryByTestId("deck-type-picker")).toBeNull();

    fireEvent.click(within(dialog()).getByRole("button", { name: t.decks.changeType }));
    fireEvent.click(screen.getByTestId("deck-type-json"));
    expect(within(dialog()).getByText(t.add.form.jsonFile)).toBeTruthy();
  });

  it("kiritilgan narsa bilan bekor qilinsa so'raladi; tasdiqdan keyin modal yopiladi", () => {
    setup();
    fireEvent.click(screen.getByTestId("deck-add"));
    fireEvent.click(screen.getByTestId("deck-type-json"));
    fireEvent.change(screen.getByTestId("json-text"), { target: { value: "{}" } });
    fireEvent.click(within(dialog()).getByRole("button", { name: t.add.actions.cancel }));
    const confirm = screen.getByText(t.decks.discardTitle).closest("dialog")!;
    fireEvent.click(within(confirm).getByRole("button", { name: t.decks.discardConfirm }));
    expect(screen.queryByTestId("deck-form")).toBeNull();
  });

  it("ro'yxatdan tahrirlash formani tur tanlashsiz ochadi", () => {
    setup();
    fireEvent.click(screen.getByText("edit-d1"));
    expect(within(dialog()).getByText(t.add.form.pdfReplace)).toBeTruthy();
    expect(within(dialog()).queryByRole("button", { name: t.decks.changeType })).toBeNull();
    expect(screen.getByTestId("deck-chapter-title").textContent).toBe("Okeanlar");
    expect(within(dialog()).getByText("9-sinf · Geografiya 9")).toBeTruthy();
  });

  it("yangi taqdimot: sinf → darslik → mundarija; taqdimoti bor mavzu belgilanadi", async () => {
    setup();
    fireEvent.click(screen.getByTestId("deck-add"));
    fireEvent.click(screen.getByTestId("deck-type-pdf"));
    const form = within(dialog());

    // Mavzu tanlanmasa saqlanmaydi.
    fireEvent.click(form.getByRole("button", { name: t.add.actions.save }));
    expect(await form.findByText(t.add.chapter.required)).toBeTruthy();

    fireEvent.click(form.getByRole("button", { name: "7" }));
    fireEvent.click(await form.findByRole("button", { name: /Geografiya 7/ }));
    await waitFor(() => expect(deckList).toHaveBeenCalledWith({ book: "b2", pageSize: 100 }));
    expect(await form.findByText(t.add.chapter.exists)).toBeTruthy();

    fireEvent.click(form.getByRole("button", { name: /Materiklar/ }));
    expect(screen.getByTestId("deck-chapter-title").textContent).toBe("Materiklar");
    expect(form.getByText("7-sinf · Geografiya 7")).toBeTruthy();
    expect(form.queryByText(t.add.chapter.required)).toBeNull();
  });

  it("PPTX tahriri PDF'dagidek: joriy taqdimot kartasi, slaydlar «Almashtirish» bilan", async () => {
    setup();
    fireEvent.click(screen.getByText("edit-p1"));
    const form = within(dialog());
    expect(screen.getByTestId("deck-current")).toBeTruthy();
    expect(form.getByText(t.current.pptx.replace("{count}", "13"))).toBeTruthy();
    expect(screen.queryByTestId("json-text")).toBeNull();

    fireEvent.click(screen.getByTestId("json-replace"));
    expect(screen.getByTestId("json-text")).toBeTruthy();
    fireEvent.click(form.getByRole("button", { name: t.current.cancelReplace }));
    expect(screen.queryByTestId("json-text")).toBeNull();

    // Slaydlarsiz saqlash: faqat mavzu (shablon o'zgarmagan) — slaydlar yuborilmaydi.
    fireEvent.click(form.getByRole("button", { name: t.add.actions.saveChanges }));
    await waitFor(() => expect(update).toHaveBeenCalledWith("p1", { chapter_id: "c1" }));
  });
});
