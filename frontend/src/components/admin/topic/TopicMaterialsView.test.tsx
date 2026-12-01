// @vitest-environment jsdom
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";

const admin = vi.hoisted(() => ({
  pdfBook: vi.fn(),
  topicQuestions: vi.fn(),
  createGameTopic: vi.fn(),
}));
const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));

vi.mock("@/lib/admin/api", () => ({ getAdminApi: () => admin }));
vi.mock("./PresentationEditor", () => ({ PresentationEditor: () => null }));
vi.mock("@/lib/i18n/navigation", () => ({
  useRouter: () => router,
  usePathname: () => "/admin/kitoblar/b1/mavzu/c1",
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { TopicMaterialsView } from "./TopicMaterialsView";

const BOOK = {
  id: "b1",
  slug: "algebra-9",
  grade: 9,
  title: { uz: "Algebra 9" },
  chapters: [{ id: "c1", title: "Kvadrat tenglamalar", page: 14, children: [] }],
};

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <QueryClientProvider client={client}>
        <TopicMaterialsView bookId="b1" topicId="c1" />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  admin.pdfBook.mockResolvedValue(BOOK);
  admin.topicQuestions.mockResolvedValue([]);
});
afterEach(cleanup);

describe("TopicMaterialsView", () => {
  it("faqat Asosiy, Taqdimot va O'yin testlari tablari", async () => {
    setup();
    await screen.findByRole("heading", { name: "Kvadrat tenglamalar" });
    const tabs = screen.getAllByRole("tab").map((tab) => tab.textContent);
    expect(tabs).toEqual([
      uz.admin.topic.tabs.main,
      uz.admin.topic.tabs.slides,
      uz.admin.topic.tabs.games,
    ]);
    expect(screen.getByRole("tab", { selected: true }).textContent).toBe(
      uz.admin.topic.tabs.slides,
    );
  });

  it("O'yinlar sahifasiga mavzu yaratib, qaytish manzili bilan o'tadi", async () => {
    admin.createGameTopic.mockResolvedValue({ id: "c1" });
    setup();
    fireEvent.click(await screen.findByRole("tab", { name: uz.admin.topic.tabs.games }));
    fireEvent.click(
      await screen.findByRole("button", { name: new RegExp(uz.admin.topic.games.edit) }),
    );
    await waitFor(() => expect(admin.createGameTopic).toHaveBeenCalledWith({ chapter_id: "c1" }));
    await waitFor(() =>
      expect(router.push).toHaveBeenCalledWith(
        "/admin/oyinlar/c1?qaytish=%2Fadmin%2Fkitoblar%2Fb1%2Fmavzu%2Fc1",
      ),
    );
  });
});
