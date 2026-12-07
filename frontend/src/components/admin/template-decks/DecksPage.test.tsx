// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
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
  template_id: "",
  status: "published",
  slide_count: 12,
  pdf_url: "https://cdn.test/d1.pdf",
} as unknown as DeckAdmin;

vi.mock("@/lib/admin/api", () => ({ getAdminApi: () => ({ subjects: async () => [] }) }));
vi.mock("@/hooks/useToast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("./DeckList", () => ({
  DeckList: ({ onEdit }: { onEdit: (deck: DeckAdmin) => void }) => (
    <button type="button" onClick={() => onEdit(deck)}>
      edit-d1
    </button>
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
    fireEvent.change(within(dialog()).getByLabelText(t.add.form.topic), {
      target: { value: "Okeanlar" },
    });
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
    expect((within(dialog()).getByLabelText(t.add.form.topic) as HTMLInputElement).value).toBe(
      "Okeanlar",
    );
  });
});
