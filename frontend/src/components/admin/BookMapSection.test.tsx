// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import type { AdminPdfBook } from "@/lib/admin/types";

const api = vi.hoisted(() => ({ pdfBook: vi.fn(), updatePdfBook: vi.fn() }));
vi.mock("@/lib/admin/api", () => ({ getAdminApi: () => api }));
vi.mock("@/hooks/useToast", () => ({ useToast: () => ({ toast: vi.fn() }) }));

import { BookMapSection } from "./BookMapSection";

const t = uz.admin.mapToggle;
const BOOK = {
  id: "book-1",
  map_enabled: false,
  chapters: [{ id: "c1", title: "Kirish", page: 1, children: [] }],
} as unknown as AdminPdfBook;

function setup(book: AdminPdfBook) {
  api.pdfBook.mockResolvedValue(book);
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <QueryClientProvider client={new QueryClient()}>
        <BookMapSection book={book} />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

afterEach(cleanup);

describe("BookMapSection", () => {
  it("turns the map on and offers to turn it off", async () => {
    api.updatePdfBook.mockResolvedValue({ ...BOOK, map_enabled: true });
    setup(BOOK);
    api.pdfBook.mockResolvedValue({ ...BOOK, map_enabled: true });

    fireEvent.click(screen.getByRole("button", { name: t.enable }));

    await waitFor(() => screen.getByRole("button", { name: t.disable }));
    expect(api.updatePdfBook).toHaveBeenCalledWith("book-1", { map_enabled: true });
  });

  it("cannot be turned on without a table of contents", () => {
    setup({ ...BOOK, chapters: [] });

    expect(screen.getByRole("button", { name: t.enable })).toHaveProperty("disabled", true);
  });
});
