// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import type { DeckDashboard } from "@/lib/template-decks/types";

const row = {
  id: "p1",
  title: "Okeanlar",
  topic: "Okeanlar",
  source: "json",
  pptx: true,
  status: "published",
  grade: 6,
  subject: "geografiya",
  subject_title: { uz: "Geografiya" },
  book_title: { uz: "Geografiya 6" },
  book_id: "b1",
  chapter_id: "c1",
  opens: 12,
  learners: 3,
};
const data = {
  days: 30,
  totals: {
    presentations: 4,
    published: 3,
    draft: 1,
    visible: 3,
    textbook: 3,
    free: 1,
    problems: 1,
    opens: 12,
    all_time_opens: 40,
    opened_presentations: 1,
    learners: 5,
    never_opened: 2,
  },
  daily: [
    { day: "2026-12-06", opens: 0 },
    { day: "2026-12-07", opens: 12 },
  ],
  by_source: [
    { source: "pptx", presentations: 3, opens: 12 },
    { source: "pdf", presentations: 1, opens: 0 },
  ],
  by_subject: [
    { slug: "geografiya", title: { uz: "Geografiya" }, presentations: 4, published: 3, opens: 12 },
  ],
  by_grade: Array.from({ length: 11 }, (_, i) => ({
    grade: i + 1,
    presentations: i === 5 ? 4 : 0,
    opens: 0,
  })),
  top: [row],
  attention: [
    { ...row, id: "p2", topic: "Materiklar", status: "draft", opens: 0, problem: "no_file" },
  ],
  coverage: [
    {
      grade: 6,
      chapters: 10,
      covered: 3,
      books: [
        {
          id: "b1",
          title: { uz: "Geografiya 6" },
          subject_title: { uz: "Geografiya" },
          status: "published",
          chapters: 10,
          covered: 3,
          published: 2,
        },
      ],
    },
  ],
} as unknown as DeckDashboard;

const dashboard = vi.fn(async () => data);
const get = vi.fn();
vi.mock("@/lib/template-decks/admin-api", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getTemplateDecksAdminApi: () => ({ dashboard, get, listTemplates: async () => [] }),
}));

import { DecksDashboard } from "./DecksDashboard";

const t = uz.templateDecks.admin.dashboard;

beforeAll(() => {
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
        <DecksDashboard />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

describe("DecksDashboard — taqdimotlar analitikasi", () => {
  it("ko'rsatkichlar, eng ko'p ochilganlar, e'tibor va qamrov; davr almashadi", async () => {
    setup();
    await screen.findByTestId("decks-dashboard");
    expect(dashboard).toHaveBeenLastCalledWith(30);
    expect(within(screen.getByTestId("kpi-opens")).getByText("12")).toBeTruthy();
    expect(within(screen.getByTestId("kpi-problems")).getByText(t.kpi.problemsHint)).toBeTruthy();
    expect(within(screen.getByTestId("decks-top")).getByText("Okeanlar")).toBeTruthy();
    expect(
      within(screen.getByTestId("decks-attention")).getByText(t.attention.problems.no_file),
    ).toBeTruthy();
    expect(
      within(screen.getByTestId("decks-coverage")).getAllByText("3 / 10 mavzu").length,
    ).toBeGreaterThan(0);

    fireEvent.click(
      screen.getByRole("button", { name: uz.admin.common.lastDays.replace("{days}", "7") }),
    );
    await waitFor(() => expect(dashboard).toHaveBeenLastCalledWith(7));
  });

  it("qator bosilsa taqdimot ko'rish oynasida ochiladi", async () => {
    get.mockResolvedValue({
      id: "p1",
      topic: "Okeanlar",
      title: "Okeanlar",
      subject: "geografiya",
      subject_title: { uz: "Geografiya" },
      grade: 6,
      source: "pdf",
      status: "published",
      slide_count: 0,
      pdf_url: null,
      pptx_url: null,
      pptx_template: null,
      chapter: null,
      render_status: "none",
      updated_at: "2026-12-07T10:00:00Z",
    });
    setup();
    fireEvent.click(await screen.findByRole("button", { name: `${t.top.view}: Okeanlar` }));
    expect(await screen.findByTestId("deck-preview")).toBeTruthy();
    expect(get).toHaveBeenCalledWith("p1");
  });
});
