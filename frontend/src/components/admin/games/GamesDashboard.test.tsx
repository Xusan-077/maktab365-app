// @vitest-environment jsdom
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import type { AdminGameCoverageTopic, AdminGameDashboard } from "@/lib/admin/types";

const admin = vi.hoisted(() => ({
  gameDashboard: vi.fn(),
  gameDashboardTopics: vi.fn(),
  createGameTopic: vi.fn(),
}));
const push = vi.hoisted(() => vi.fn());

vi.mock("@/lib/admin/api", () => ({ getAdminApi: () => admin }));
vi.mock("@/lib/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
  useRouter: () => ({ push }),
}));

vi.mock("@/components/pdf/usePdfDocument", () => ({
  usePdfDocument: (bookId: string) => ({
    doc: { numPages: 40, bookId },
    loading: false,
    error: null,
    reload: vi.fn(),
  }),
}));
vi.mock("@/components/pdf/PdfPageCanvas", () => ({
  PdfPageCanvas: ({ pageNumber, onRendered }: { pageNumber: number; onRendered?: () => void }) => {
    onRendered?.();
    return <canvas data-testid="pdf-page" data-page={pageNumber} />;
  },
}));

import { GamesDashboard } from "./GamesDashboard";

const t = uz.admin.games.dashboard;

const topic = (id: string, over: Partial<AdminGameCoverageTopic> = {}): AdminGameCoverageTopic => ({
  id,
  title: id,
  kind: "textbook" as const,
  level: 0,
  has_topic: true,
  page: 1,
  end_page: 1,
  questions: 10,
  active_questions: 10,
  incomplete_questions: 0,
  playable: true,
  sessions: 2,
  ...over,
});

function dashboard(over: Partial<AdminGameDashboard> = {}): AdminGameDashboard {
  return {
    days: 30,
    min_questions: 8,
    totals: {
      sessions: 5,
      finished: 4,
      players: 3,
      avg_duration_seconds: 125,
      topics: 2,
      playable_topics: 1,
      questions: 13,
      active_questions: 13,
      incomplete_questions: 2,
    },
    daily: [
      { day: "2026-12-03", sessions: 2, finished: 2 },
      { day: "2026-12-04", sessions: 3, finished: 2 },
    ],
    by_game: [
      { game_type: "omad-charhi", sessions: 3 },
      { game_type: "sirli-quti", sessions: 2 },
    ],
    by_subject: [
      { slug: "algebra", title: { uz: "Algebra" }, sessions: 4 },
      { slug: null, title: null, sessions: 1 },
    ],
    by_grade: Array.from({ length: 11 }, (_, index) => ({
      grade: index + 1,
      sessions: index === 8 ? 5 : 0,
    })),
    top_topics: [{ id: "t1", title: "Kasrlar", grade: 9, subject: { uz: "Algebra" }, sessions: 4 }],
    coverage: [
      {
        grade: 9,
        books: [
          {
            id: "b1",
            title: { uz: "Algebra 9" },
            subject: { uz: "Algebra" },
            chapters: 12,
            covered_chapters: 2,
            topics: 2,
            playable_topics: 1,
            problem_topics: 1,
            questions: 13,
            incomplete_questions: 2,
            sessions: 4,
          },
        ],
      },
    ],
    ...over,
  };
}

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <QueryClientProvider client={client}>
        <GamesDashboard returnTo="/admin/oyinlar" />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  admin.gameDashboard.mockResolvedValue(dashboard());
  admin.gameDashboardTopics.mockResolvedValue([
    topic("Kasrlar"),
    topic("Tenglamalar", {
      questions: 3,
      active_questions: 3,
      playable: false,
      incomplete_questions: 2,
    }),
    topic("Bob 2", {
      has_topic: false,
      page: 10,
      end_page: 13,
      questions: 0,
      active_questions: 0,
      playable: false,
      sessions: 0,
    }),
    topic("Bo'lim 2.1", {
      level: 1,
      questions: 0,
      active_questions: 0,
      playable: false,
      sessions: 0,
    }),
  ]);
});
afterEach(cleanup);

describe("GamesDashboard", () => {
  it("ko'rsatkichlar va o'yin turlari ulushi", async () => {
    setup();
    await screen.findByTestId("games-dashboard");
    expect(admin.gameDashboard).toHaveBeenCalledWith(30);
    expect(screen.getByTestId("kpi-sessions").textContent).toContain("5");
    expect(screen.getByTestId("kpi-duration").textContent).toContain("2 daq 5 s");
    expect(screen.getByTestId("kpi-incomplete").textContent).toContain(t.kpi.incompleteHint);
    const games = within(screen.getByTestId("games-by-game")).getAllByRole("listitem");
    expect(games.map((item) => item.textContent)).toEqual([
      "Sirli quti2 ta · 40%",
      "Omad charhi3 ta · 60%",
      "Arqon tortish0 ta · 0%",
    ]);
    expect(screen.getByTestId("games-by-subject").textContent).toContain(t.subjects.free);
  });

  it("davr almashsa qayta so'raydi", async () => {
    setup();
    await screen.findByTestId("games-dashboard");
    fireEvent.click(screen.getByRole("button", { name: "7 kun" }));
    expect(admin.gameDashboard).toHaveBeenLastCalledWith(7);
  });

  it("ustun ustida tooltip", async () => {
    setup();
    const chart = await screen.findByTestId("games-activity-chart");
    const columns = chart.querySelectorAll('[role="img"] > div');
    fireEvent.mouseEnter(columns[1]);
    expect(within(chart).getByRole("tooltip").textContent).toBe("4-dek: 3 ta o'yin");
  });

  it("qamrov: darslik ochilgandagina mavzular so'raladi", async () => {
    setup();
    await screen.findByTestId("games-dashboard");
    const book = screen.getByTestId("coverage-book") as HTMLDetailsElement;
    expect(book.textContent).toContain("Algebra 9");
    expect(book.textContent).toContain("12 ta mavzu · 2 tasida o'yin bor · 13 ta savol");
    expect(book.textContent).toContain("1/12");
    expect(screen.queryAllByTestId("coverage-topic")).toHaveLength(0);
    expect(admin.gameDashboardTopics).not.toHaveBeenCalled();

    book.open = true;
    fireEvent(book, new Event("toggle"));
    await screen.findAllByTestId("coverage-topic");
    expect(admin.gameDashboardTopics).toHaveBeenCalledWith(30, 9, "b1");
    const all = screen.getAllByTestId("coverage-topic");
    expect(all).toHaveLength(4);
    const broken = all[1];
    expect(within(broken).getByText("2 ta chala")).toBeTruthy();
    expect(screen.getByText("Yana 5 ta kerak")).toBeTruthy();
    // O'yini yo'q mavzular kulrang: qo'shilmagani ham, savolsizi ham.
    expect(all.map((row) => row.dataset.game)).toEqual(["yes", "yes", "no", "no"]);
    expect(within(all[2]).getByText(t.coverage.noGame)).toBeTruthy();
    expect(all[3].querySelector("a")?.getAttribute("href")).toBe(
      "/admin/oyinlar/Bo'lim 2.1?qaytish=%2Fadmin%2Foyinlar",
    );

    fireEvent.click(screen.getByTestId("coverage-only-problems"));
    const rows = screen.getAllByTestId("coverage-topic");
    expect(rows).toHaveLength(1);
    expect(rows[0].querySelector("a")?.getAttribute("href")).toBe(
      "/admin/oyinlar/Tenglamalar?qaytish=%2Fadmin%2Foyinlar",
    );
    expect(admin.gameDashboardTopics).toHaveBeenCalledTimes(1);
  });

  it("qamrov: mavzuni darslikda ochish — modalda faqat shu mavzu betlari", async () => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.open = true;
    };
    setup();
    await screen.findByTestId("games-dashboard");
    const book = screen.getByTestId("coverage-book") as HTMLDetailsElement;
    book.open = true;
    fireEvent(book, new Event("toggle"));
    await screen.findAllByTestId("coverage-topic");
    fireEvent.click(screen.getByRole("button", { name: "«Bob 2» mavzusini darslikda ochish" }));

    const viewer = await screen.findByTestId("topic-pages");
    expect(screen.getByText("Darslikdagi 10–13-betlar")).toBeTruthy();
    expect(within(viewer).getByTestId("pdf-page").dataset.page).toBe("10");
    const prev = within(viewer).getByRole("button", { name: "Oldingi bet" }) as HTMLButtonElement;
    const next = within(viewer).getByRole("button", { name: "Keyingi bet" }) as HTMLButtonElement;
    expect(prev.disabled).toBe(true);
    for (let i = 0; i < 5; i += 1) fireEvent.click(next);
    expect(within(viewer).getByTestId("pdf-page").dataset.page).toBe("13");
    expect(next.disabled).toBe(true);
    expect(within(viewer).getByTestId("topic-pages-position").textContent).toBe("13-bet · 4/4");
    fireEvent.keyDown(viewer, { key: "ArrowLeft" });
    expect(within(viewer).getByTestId("pdf-page").dataset.page).toBe("12");
  });

  it("qamrov: qo'shilmagan mavzu bosilganda o'yin mavzusi yaratiladi", async () => {
    admin.createGameTopic.mockResolvedValue({ id: "Bob 2" });
    setup();
    await screen.findByTestId("games-dashboard");
    const book = screen.getByTestId("coverage-book") as HTMLDetailsElement;
    book.open = true;
    fireEvent(book, new Event("toggle"));
    await screen.findAllByTestId("coverage-topic");
    fireEvent.click(
      screen.getByRole("button", { name: "«Bob 2» mavzusiga o'yin savollari qo'shish" }),
    );
    await vi.waitFor(() =>
      expect(push).toHaveBeenCalledWith("/admin/oyinlar/Bob 2?qaytish=%2Fadmin%2Foyinlar"),
    );
    expect(admin.createGameTopic).toHaveBeenCalledWith({ chapter_id: "Bob 2" });
  });
});
