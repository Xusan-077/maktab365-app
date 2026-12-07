// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import type { AdminOverview } from "@/lib/admin/types";
import uz from "@/lib/i18n/messages/uz.json";

const day = (d: string, book_opens: number) => ({
  day: d,
  book_opens,
  deck_opens: 1,
  game_sessions: 2,
  downloads: 0,
  signups: 0,
});
const data = {
  days: 30,
  totals: {
    users: 10,
    students: 7,
    teachers: 2,
    staff: 1,
    active_learners: 4,
    subjects: 12,
    questions: 80,
    page_views: 55,
    new_messages: 3,
  },
  period: { book_opens: 20, deck_opens: 5, game_sessions: 6, downloads: 2, signups: 3 },
  previous: { book_opens: 10, deck_opens: 10, game_sessions: 0, downloads: 2, signups: 1 },
  daily: [day("2026-12-06", 8), day("2026-12-07", 12)],
  content: [
    { key: "textbooks", total: 10, ready: 7, problems: 1, draft: 2 },
    { key: "library", total: 4, ready: 4, problems: 0, draft: 0 },
    { key: "presentations", total: 5, ready: 3, problems: 1, draft: 1 },
    { key: "games", total: 6, ready: 2, problems: 2, draft: 2 },
  ],
  subjects: [
    {
      slug: "algebra",
      title: { uz: "Algebra" },
      book_opens: 10,
      deck_opens: 2,
      game_sessions: 3,
      total: 15,
    },
  ],
} as unknown as AdminOverview;

const overview = vi.fn(async () => data);
const dashboard = vi.fn(async () => ({
  pdf_books: { total: 0, draft: 0, published: 0 },
  subjects_count: 0,
  new_messages: 0,
  recent_messages: [],
  recent_activity: [],
}));
vi.mock("@/lib/admin/api", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getAdminApi: () => ({ overview, dashboard }),
}));

import { DashboardView } from "./DashboardView";

const t = uz.admin.overview;
afterEach(cleanup);

function setup() {
  // jsdom'da ResizeObserver yo'q — diagramma o'lchamini qo'lda beramiz.
  globalThis.ResizeObserver = class {
    constructor(private cb: ResizeObserverCallback) {}
    observe() {
      this.cb([{ contentRect: { width: 600 } } as ResizeObserverEntry], this as never);
    }
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="uz" messages={uz}>
        <DashboardView />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

describe("DashboardView — admin bosh sahifasi", () => {
  it("ko'rsatkichlar oldingi davr bilan, kontent va fanlar; davr almashadi", async () => {
    setup();
    await screen.findByTestId("overview");
    expect(overview).toHaveBeenLastCalledWith(30);
    const opens = screen.getByTestId("kpi-book-opens");
    expect(within(opens).getByText("20")).toBeTruthy();
    expect(within(opens).getByText("+100%")).toBeTruthy();
    expect(within(screen.getByTestId("kpi-deck-opens")).getByText("−50%")).toBeTruthy();
    expect(within(screen.getByTestId("kpi-games")).getByText(t.trend.new)).toBeTruthy();
    expect(within(screen.getByTestId("overview-content")).getByText("7 / 10 tayyor")).toBeTruthy();
    expect(within(screen.getByTestId("overview-subjects")).getByText("Algebra")).toBeTruthy();
    expect(within(screen.getByTestId("overview-users")).getByText(t.users.students)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: t.lastDays.replace("{days}", "7") }));
    await waitFor(() => expect(overview).toHaveBeenLastCalledWith(7));
  });

  it("legenda seriyani yashiradi/ko'rsatadi, klaviatura bilan kun tanlanadi", async () => {
    setup();
    await screen.findByTestId("overview");
    const downloads = screen.getByTestId("legend-downloads");
    expect(downloads.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(downloads);
    expect(downloads.getAttribute("aria-pressed")).toBe("true");

    const chart = screen.getByTestId("overview-activity-chart");
    fireEvent.keyDown(chart, { key: "End" });
    const tooltip = screen.getByTestId("overview-activity-chart-tooltip");
    expect(within(tooltip).getByText(t.series.book_opens)).toBeTruthy();
    expect(within(tooltip).getByText("12")).toBeTruthy();
    fireEvent.keyDown(chart, { key: "ArrowLeft" });
    expect(
      within(screen.getByTestId("overview-activity-chart-tooltip")).getByText("8"),
    ).toBeTruthy();
  });
});
