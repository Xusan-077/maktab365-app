// @vitest-environment jsdom
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi, beforeAll } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import { gameTopic, stubDialog } from "./test-fixtures";

const admin = vi.hoisted(() => ({ gameTopics: vi.fn(), subjects: vi.fn() }));
const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
const search = vi.hoisted(() => ({ value: "sinf=5&tur=erkin" }));

vi.mock("@/lib/admin/api", () => ({ getAdminApi: () => admin }));
vi.mock("@/lib/i18n/navigation", () => ({
  useRouter: () => router,
  usePathname: () => "/admin/oyinlar",
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(search.value) }));

import { GameTopicsView } from "./GameTopicsView";

const t = uz.admin.games;

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <QueryClientProvider client={client}>
        <GameTopicsView />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  search.value = "sinf=5&tur=erkin";
  admin.subjects.mockResolvedValue([]);
  admin.gameTopics.mockResolvedValue({ count: 1, results: [gameTopic()] });
  stubDialog();
});
beforeAll(() => {
  Element.prototype.scrollIntoView = function scrollIntoView() {};
});
afterEach(cleanup);

const gradeSelect = () => screen.getByRole("combobox", { name: t.filters.gradesLabel });

describe("GameTopicsView", () => {
  it("URL filtrlari bilan so'raydi va tanlangan sinfni belgilaydi", async () => {
    setup();
    await screen.findByText("Poytaxtlar");
    expect(admin.gameTopics).toHaveBeenCalledWith(
      expect.objectContaining({ grade: 5, kind: "free" }),
    );
    expect(gradeSelect().textContent).toContain("5-sinf");
  });

  it("fan va holat filtrlari URL'dan so'rovga ketadi", async () => {
    search.value = "sinf=9&fan=algebra&holat=savol-kerak";
    setup();
    await screen.findByText("Poytaxtlar");
    expect(admin.gameTopics).toHaveBeenCalledWith(
      expect.objectContaining({ grade: 9, subject: "algebra", status: "needs" }),
    );
    expect(screen.getByRole("button", { name: t.filters.clear })).toBeTruthy();
  });

  it("sinf tanlansa URL yangilanadi, sahifa tushadi", async () => {
    search.value = "sinf=5&sahifa=3";
    setup();
    await screen.findByText("Poytaxtlar");
    fireEvent.click(gradeSelect());
    fireEvent.click(screen.getByRole("option", { name: "7-sinf" }));
    expect(router.replace).toHaveBeenCalledWith("/admin/oyinlar?sinf=7");
  });

  it("qator havolasi qaytish manzilini olib yuradi", async () => {
    setup();
    const link = (await screen.findByText("Poytaxtlar")).closest("a")!;
    expect(link.getAttribute("href")).toBe(
      "/admin/oyinlar/t1?qaytish=%2Fadmin%2Foyinlar%3Fsinf%3D5%26tur%3Derkin",
    );
  });

  it("tayyorlik: yana nechta savol kerakligi ko'rinadi", async () => {
    setup();
    await screen.findByText("Poytaxtlar");
    expect(screen.getByText(t.readiness.needs.replace("{count}", "5"))).toBeTruthy();
  });

  it("o'ynaladigan mavzuda «O'ynaladi» holati", async () => {
    admin.gameTopics.mockResolvedValue({
      count: 1,
      results: [gameTopic({ active_question_count: 9, question_count: 9, playable: true })],
    });
    setup();
    expect(await screen.findByText(t.readiness.playable)).toBeTruthy();
  });

  it("bo'sh holatda birinchi mavzuni qo'shishga chaqiradi", async () => {
    search.value = "";
    admin.gameTopics.mockResolvedValue({ count: 0, results: [] });
    setup();
    await screen.findByText(t.empty);
    expect(screen.getAllByRole("button", { name: t.add }).length).toBe(2);
  });

  it("filtr natijasiz bo'lsa — tozalash", async () => {
    admin.gameTopics.mockResolvedValue({ count: 0, results: [] });
    setup();
    await screen.findByText(t.emptyFiltered);
    fireEvent.click(screen.getAllByRole("button", { name: t.filters.clear })[0]);
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith("/admin/oyinlar?bolim=mavzular"),
    );
  });
});
