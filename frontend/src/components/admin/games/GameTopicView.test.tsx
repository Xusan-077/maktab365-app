// @vitest-environment jsdom
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import { gameTopic, stubDialog } from "./test-fixtures";

const admin = vi.hoisted(() => ({
  gameTopic: vi.fn(),
  updateGameTopic: vi.fn(),
  deleteGameTopic: vi.fn(),
  subjects: vi.fn(),
}));
const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
const search = vi.hoisted(() => ({ value: "" }));

vi.mock("@/lib/admin/api", () => ({ getAdminApi: () => admin }));
vi.mock("@/components/admin/topic/QuestionsEditor", () => ({ QuestionsEditor: () => null }));
vi.mock("@/components/admin/AdminRoleProvider", () => ({
  useAdminIdentity: () => ({ role: "admin" }),
}));
vi.mock("@/hooks/useToast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@/lib/i18n/navigation", () => ({
  useRouter: () => router,
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(search.value),
}));

import { GameTopicView } from "./GameTopicView";

const t = uz.admin.games.topic;

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <QueryClientProvider client={client}>
        <GameTopicView id="t1" />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

const backLink = () => screen.getByRole("link", { name: new RegExp(`${t.back}|${t.toList}`) });

beforeEach(() => {
  vi.clearAllMocks();
  search.value = "";
  admin.subjects.mockResolvedValue([]);
  admin.gameTopic.mockResolvedValue(gameTopic());
  stubDialog();
});
afterEach(cleanup);

describe("GameTopicView", () => {
  it("«Orqaga» kelgan joyga qaytaradi", async () => {
    search.value = "qaytish=%2Fadmin%2Fbooks%2Fb1%2Ftopic%2Fc1";
    setup();
    await screen.findByRole("heading", { name: "Poytaxtlar" });
    expect(backLink().getAttribute("href")).toBe("/admin/books/b1/topic/c1");
  });

  it("tashqi qaytish manzili rad etiladi", async () => {
    search.value = "qaytish=https%3A%2F%2Fevil.com";
    setup();
    await screen.findByRole("heading", { name: "Poytaxtlar" });
    expect(backLink().getAttribute("href")).toBe("/admin/games");
  });

  it("erkin mavzu nomi saqlanadi", async () => {
    admin.updateGameTopic.mockResolvedValue(gameTopic({ title: "Davlatlar" }));
    setup();
    const input = await screen.findByLabelText(uz.admin.games.create.free.name);
    fireEvent.change(input, { target: { value: "Davlatlar" } });
    fireEvent.click(await screen.findByRole("button", { name: uz.admin.edit.save }));
    await waitFor(() =>
      expect(admin.updateGameTopic).toHaveBeenCalledWith("t1", {
        title: "Davlatlar",
        grade: 5,
        subject: null,
        is_active: true,
      }),
    );
  });

  it("saqlanmagan o'zgarish bilan chiqishda ogohlantiradi", async () => {
    setup();
    const input = await screen.findByLabelText(uz.admin.games.create.free.name);
    fireEvent.change(input, { target: { value: "Davlatlar" } });
    fireEvent.click(backLink());
    expect(await screen.findByText(uz.admin.edit.leaveTitle)).toBeTruthy();
  });

  it("darslik mavzusida forma yo'q, darslikka havola bor", async () => {
    admin.gameTopic.mockResolvedValue(
      gameTopic({
        kind: "textbook",
        title: "Kvadrat tenglamalar",
        textbook: { id: "b1", title: { uz: "Algebra 9" } },
        chapter_id: "t1",
        chapter_position: "2.1",
        page: 14,
      }),
    );
    setup();
    await screen.findByRole("heading", { name: "Kvadrat tenglamalar" });
    expect(screen.queryByLabelText(uz.admin.games.create.free.name)).toBeNull();
    expect(
      screen.getByRole("link", { name: new RegExp(t.source.openTopic) }).getAttribute("href"),
    ).toBe("/admin/books/b1/topic/t1");
  });

  it("savollar yetmasa — sinab ko'rish o'chiq", async () => {
    setup();
    await screen.findByRole("heading", { name: "Poytaxtlar" });
    const tryButton = screen.getByRole("button", { name: new RegExp(t.tryGame) });
    expect(tryButton.hasAttribute("disabled")).toBe(true);
  });

  it("o'ynaladigan mavzuda o'yinlar sahifasiga havola", async () => {
    admin.gameTopic.mockResolvedValue(
      gameTopic({ playable: true, active_question_count: 8, question_count: 8 }),
    );
    setup();
    const link = await screen.findByRole("link", { name: new RegExp(t.tryGame) });
    expect(link.getAttribute("href")).toBe("/games?q=Poytaxtlar&grade=5");
  });

  it("o'chirilgach qaytish manziliga o'tadi", async () => {
    search.value = "qaytish=%2Fadmin%2Fgames%3Fsinf%3D5";
    admin.deleteGameTopic.mockResolvedValue(undefined);
    setup();
    fireEvent.click(await screen.findByRole("button", { name: t.danger.delete }));
    const buttons = await screen.findAllByRole("button", { name: t.danger.delete });
    fireEvent.click(buttons[buttons.length - 1]);
    await waitFor(() => expect(admin.deleteGameTopic).toHaveBeenCalledWith("t1"));
    expect(router.replace).toHaveBeenCalledWith("/admin/games?sinf=5");
  });

  it("topilmasa — ro'yxatga qaytish", async () => {
    admin.gameTopic.mockRejectedValue(Object.assign(new Error("nf"), { status: 404 }));
    setup();
    expect(await screen.findByText(t.notFound)).toBeTruthy();
  });
});
