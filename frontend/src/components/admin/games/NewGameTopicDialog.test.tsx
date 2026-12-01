// @vitest-environment jsdom
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import { stubDialog } from "./test-fixtures";

const admin = vi.hoisted(() => ({
  createGameTopic: vi.fn(),
  subjects: vi.fn(),
  pdfBooks: vi.fn(),
  pdfBook: vi.fn(),
  gameTopics: vi.fn(),
}));
const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));

vi.mock("@/lib/admin/api", () => ({ getAdminApi: () => admin }));
vi.mock("@/lib/i18n/navigation", () => ({
  useRouter: () => router,
  Link: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

import { NewGameTopicDialog } from "./NewGameTopicDialog";

const t = uz.admin.games.create;

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <QueryClientProvider client={client}>
        <NewGameTopicDialog open onOpenChange={vi.fn()} returnTo="/admin/oyinlar?sinf=6" />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  admin.subjects.mockResolvedValue([
    { id: "s1", slug: "geografiya", title: { uz: "Geografiya" }, grades: [5, 6, 7] },
    { id: "s2", slug: "algebra", title: { uz: "Algebra" }, grades: [7, 8, 9] },
  ]);
  admin.gameTopics.mockResolvedValue({ count: 0, results: [] });
  stubDialog();
});
afterEach(cleanup);

describe("NewGameTopicDialog", () => {
  it("erkin mavzu: nom va sinfsiz yuborilmaydi", async () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: new RegExp(t.free.title) }));
    fireEvent.click(await screen.findByRole("button", { name: t.submit }));
    expect(await screen.findByText(t.errors.title)).toBeTruthy();
    expect(screen.getByText(t.errors.grade)).toBeTruthy();
    expect(admin.createGameTopic).not.toHaveBeenCalled();
  });

  it("erkin mavzu yaratiladi va sahifasiga o'tiladi", async () => {
    admin.createGameTopic.mockResolvedValue({ id: "new1" });
    setup();
    fireEvent.click(screen.getByRole("button", { name: new RegExp(t.free.title) }));
    fireEvent.change(await screen.findByLabelText(t.free.name), {
      target: { value: "  Poytaxtlar " },
    });
    fireEvent.click(screen.getByRole("button", { name: "6" }));
    fireEvent.click(screen.getByRole("button", { name: t.submit }));
    await waitFor(() =>
      expect(admin.createGameTopic).toHaveBeenCalledWith({ title: "Poytaxtlar", grade: 6 }),
    );
    expect(router.push).toHaveBeenCalledWith(
      "/admin/oyinlar/new1?qaytish=%2Fadmin%2Foyinlar%3Fsinf%3D6",
    );
  });

  it("orqaga qaytib tur o'zgartiriladi", async () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: new RegExp(t.free.title) }));
    fireEvent.click(await screen.findByRole("button", { name: t.back }));
    expect(screen.getByRole("button", { name: new RegExp(t.textbook.title) })).toBeTruthy();
  });

  it("darslik mavzusi: sinf, darslik, bo'lim tanlanadi", async () => {
    admin.pdfBooks.mockResolvedValue({
      count: 1,
      results: [{ id: "b1", title: { uz: "Algebra 9" }, grade: 9, cover_url: null }],
    });
    admin.pdfBook.mockResolvedValue({
      id: "b1",
      title: { uz: "Algebra 9" },
      chapters: [
        { id: "c1", title: "Kvadrat tenglamalar", page: 3, children: [] },
        {
          id: "c2",
          title: "Funksiyalar",
          page: 9,
          children: [{ id: "c3", title: "Grafik", page: 10 }],
        },
      ],
    });
    admin.gameTopics.mockResolvedValue({
      count: 1,
      results: [{ id: "c1", chapter_id: "c1", question_count: 12 }],
    });
    admin.createGameTopic.mockResolvedValue({ id: "c3" });
    setup();
    fireEvent.click(screen.getByRole("button", { name: new RegExp(t.textbook.title) }));
    fireEvent.click(await screen.findByRole("button", { name: "9" }));
    fireEvent.click(await screen.findByRole("button", { name: /Algebra 9/ }));
    expect(await screen.findByText(t.textbook.exists.replace("{count}", "12"))).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Grafik/ }));
    await waitFor(() => expect(admin.createGameTopic).toHaveBeenCalledWith({ chapter_id: "c3" }));
    expect(router.push).toHaveBeenCalledWith(
      "/admin/oyinlar/c3?qaytish=%2Fadmin%2Foyinlar%3Fsinf%3D6",
    );
  });
});
