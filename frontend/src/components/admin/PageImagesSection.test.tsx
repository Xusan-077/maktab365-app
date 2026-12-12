// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import type { AdminPdfBook } from "@/lib/admin/types";
import uz from "@/lib/i18n/messages/uz.json";

const api = vi.hoisted(() => ({ pdfBook: vi.fn(), renderPdfPages: vi.fn() }));
vi.mock("@/lib/admin/api", () => ({ getAdminApi: () => api }));

import { PageImagesSection } from "./PageImagesSection";

const t = uz.admin.pageImages;

const book = (over: Partial<AdminPdfBook> = {}) =>
  ({
    id: "b1",
    has_file: true,
    page_count: 240,
    pages_eligible: true,
    pages_status: "none",
    pages_done: 0,
    pages_error: "",
    ...over,
  }) as AdminPdfBook;

function setup(initial: AdminPdfBook) {
  api.pdfBook.mockResolvedValue(initial);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <QueryClientProvider client={client}>
        <PageImagesSection book={initial} />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe("PageImagesSection", () => {
  it("aylantirilmoqda: holatda bet sanog'i", () => {
    setup(book({ pages_status: "processing", pages_done: 40 }));

    expect(screen.getByTestId("pages-status").textContent).toBe("Aylantirilmoqda 40/240");
  });

  it("«Qayta aylantirish» navbatga qo'yadi va holatni yangilaydi", async () => {
    setup(book({ pages_status: "done" }));
    const queued = book({ pages_status: "queued" });
    api.renderPdfPages.mockResolvedValue(queued);
    api.pdfBook.mockResolvedValue(queued);

    fireEvent.click(screen.getByRole("button", { name: t.rerender }));

    await waitFor(() => expect(api.renderPdfPages).toHaveBeenCalledWith("b1"));
    await waitFor(() =>
      expect(screen.getByTestId("pages-status").textContent).toBe(t.status.queued),
    );
  });

  it("yuklab olish yopiq: tugma yo'q, sababi yoziladi", () => {
    setup(book({ pages_eligible: false }));

    expect(screen.getByText(t.closed)).toBeTruthy();
    expect(screen.queryByTestId("render-pages")).toBeNull();
  });

  it("qoralama: rasm nashr qilingach tayyorlanadi", () => {
    setup(book({ status: "draft", pages_eligible: false }));

    expect(screen.getByText(t.draft)).toBeTruthy();
    expect(screen.queryByTestId("render-pages")).toBeNull();
  });
});
