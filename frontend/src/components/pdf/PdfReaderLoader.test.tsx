// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import { ApiError } from "@/lib/api/types";

const api = vi.hoisted(() => ({ bookBySlug: vi.fn() }));
vi.mock("@/lib/pdf-books/api", () => ({ getPdfBooksApi: () => api, PDF_PAGE_SIZE: 24 }));
// O'qish oynasining o'zi kerak emas: qaysi id bilan ochilgani tekshiriladi.
vi.mock("next/dynamic", () => ({
  default: () =>
    function Reader({ bookId }: { bookId: string }) {
      return <div data-testid="reader" data-book={bookId} />;
    },
}));

import { PdfReaderLoader } from "./PdfReaderLoader";

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <QueryClientProvider client={client}>
        <PdfReaderLoader slug="9-sinf-algebra" />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  api.bookBySlug.mockReset();
});

describe("PdfReaderLoader (slug bo'yicha)", () => {
  it("topilgan kitobni id bilan ochadi", async () => {
    api.bookBySlug.mockResolvedValue({ id: "book-1" });
    setup();
    expect((await screen.findByTestId("reader")).dataset.book).toBe("book-1");
  });

  it("404 da o'qish oynasi o'zi «topilmadi» ni ko'rsatadi", async () => {
    api.bookBySlug.mockRejectedValue(new ApiError("x", 404, { code: "not_found" }));
    setup();
    expect((await screen.findByTestId("reader")).dataset.book).toBe("9-sinf-algebra");
  });

  it("tarmoq xatosida slug'ni id deb yubormaydi: «Qayta urinish» chiqadi", async () => {
    api.bookBySlug.mockRejectedValue(new ApiError("x", 0, { code: "network_error" }));
    setup();
    expect(await screen.findByText(uz.pdfBooks.reader.loadError)).toBeTruthy();
    expect(screen.getByRole("button", { name: uz.pdfBooks.reader.retry })).toBeTruthy();
    expect(screen.queryByTestId("reader")).toBeNull();
  });
});
