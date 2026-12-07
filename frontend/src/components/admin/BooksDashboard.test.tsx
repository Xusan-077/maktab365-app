// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import type { BooksDashboard as Dashboard } from "@/lib/admin/types";
import uz from "@/lib/i18n/messages/uz.json";

const book = {
  id: "b1",
  slug: "9-sinf-algebra",
  title: { uz: "Algebra 9" },
  grade: 9,
  subject_title: { uz: "Algebra" },
  status: "published",
};
const data = {
  days: 30,
  totals: {
    textbooks: 2,
    published: 1,
    draft: 1,
    pages: 50,
    problems: 1,
    opens: 3,
    downloads: 1,
    all_time_downloads: 7,
    page_views: 4,
    readers: 2,
    finished: 1,
    bookmarks: 5,
    never_opened: 0,
  },
  daily: [
    { day: "2026-12-06", opens: 0, downloads: 0 },
    { day: "2026-12-07", opens: 3, downloads: 1 },
  ],
  by_grade: Array.from({ length: 11 }, (_, i) => ({
    grade: i + 1,
    books: i === 8 ? 2 : 0,
    published: i === 8 ? 1 : 0,
    opens: i === 8 ? 3 : 0,
  })),
  by_subject: [{ slug: "algebra", title: { uz: "Algebra" }, books: 2, opens: 3, downloads: 1 }],
  top_books: [{ ...book, opens: 3, downloads: 1, readers: 2, finished: 1 }],
  top_pages: [{ ...book, page: 7, views: 4 }],
  attention: [
    {
      ...book,
      id: "b2",
      title: { uz: "Geometriya 9" },
      status: "draft",
      problems: ["no_file", "draft"],
    },
  ],
  coverage: Array.from({ length: 11 }, (_, i) => ({
    grade: i + 1,
    expected: i === 8 ? 2 : 0,
    covered: i === 8 ? 1 : 0,
    subjects:
      i === 8
        ? [
            { slug: "algebra", title: { uz: "Algebra" }, books: 1, published: 1 },
            { slug: "fizika", title: { uz: "Fizika" }, books: 0, published: 0 },
          ]
        : [],
  })),
  library: {
    total: 3,
    published: 2,
    readers: 1,
    bookmarks: 1,
    by_type: [{ id: "t1", name: { uz: "Badiiy" }, books: 3, published: 2 }],
    by_language: [{ language: "uz", books: 3 }],
    top: [{ id: "l1", title: "O'tkan kunlar", author: "A. Qodiriy", readers: 1 }],
  },
} as unknown as Dashboard;

const booksDashboard = vi.fn(async () => data);
vi.mock("@/lib/admin/api", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getAdminApi: () => ({ booksDashboard }),
}));

import { BooksDashboard } from "./BooksDashboard";

const t = uz.admin.booksDashboard;
afterEach(cleanup);

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="uz" messages={uz}>
        <BooksDashboard />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

describe("BooksDashboard — kitoblar analitikasi", () => {
  it("ko'rsatkichlar, top, kamchiliklar, qamrov va Kutubxona; davr almashadi", async () => {
    setup();
    await screen.findByTestId("books-dashboard");
    expect(booksDashboard).toHaveBeenLastCalledWith(30);
    expect(within(screen.getByTestId("kpi-downloads")).getByText("1")).toBeTruthy();
    expect(within(screen.getByTestId("kpi-problems")).getByText(t.kpi.problemsHint)).toBeTruthy();
    expect(within(screen.getByTestId("books-top")).getByText("Algebra 9")).toBeTruthy();
    const attention = screen.getByTestId("books-attention");
    expect(within(attention).getByText(t.attention.problems.no_file)).toBeTruthy();
    expect(within(attention).getByText(t.attention.problems.draft)).toBeTruthy();
    expect(within(screen.getByTestId("books-pages")).getByText("7-bet")).toBeTruthy();
    const coverage = screen.getByTestId("books-coverage");
    expect(within(coverage).getByText("1 / 2 fan")).toBeTruthy();
    expect(within(coverage).getByText(t.coverage.missing)).toBeTruthy();
    expect(screen.getByText("O'tkan kunlar")).toBeTruthy();
    expect(within(screen.getByTestId("books-library")).getByText("3")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: t.lastDays.replace("{days}", "90") }));
    await waitFor(() => expect(booksDashboard).toHaveBeenLastCalledWith(90));
  });
});
