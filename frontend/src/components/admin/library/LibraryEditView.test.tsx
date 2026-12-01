// @vitest-environment jsdom
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import type { AdminBook } from "@/lib/library/admin-api";

const lib = vi.hoisted(() => ({
  get: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  transition: vi.fn(),
  types: vi.fn(),
}));
const admin = vi.hoisted(() => ({ upload: vi.fn() }));
const router = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("@/lib/library/admin-api", () => ({ getAdminLibraryApi: () => lib }));
vi.mock("@/lib/admin/api", () => ({ getAdminApi: () => admin }));
vi.mock("@/lib/library/admin-queries", () => ({
  libraryKeys: { root: ["library"] },
  libraryQueries: {
    book: (id: string) => ({ queryKey: ["library", "book", id], queryFn: () => lib.get(id) }),
    types: () => ({ queryKey: ["library", "types"], queryFn: () => lib.types() }),
  },
}));
vi.mock("@/components/admin/AdminRoleProvider", () => ({
  useAdminIdentity: () => ({ role: "admin" }),
}));
vi.mock("@/hooks/useToast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@/lib/i18n/navigation", () => ({
  useRouter: () => router,
  Link: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("./LibraryFileCard", () => ({ LibraryFileCard: () => null }));
vi.mock("@/components/admin/DownloadButtons", () => ({ DownloadButtons: () => null }));

import { LibraryEditView } from "./LibraryEditor";

const BOOK = {
  id: "b1",
  title: "Kitob",
  author: "Muallif",
  book_type: "t1",
  book_type_info: { slug: "badiiy", name: { uz: "Badiiy" } },
  reading_mode: "standard",
  grade_level: null,
  language: "uz",
  description: "",
  chapters: [],
  has_file: true,
  cover_url: null,
  is_published: false,
  allowed_transitions: ["published"],
  status: "ready",
  updated_at: "2026-01-01T00:00:00Z",
} as unknown as AdminBook;

let client: QueryClient;
const e = uz.admin.edit;
const titleInput = () =>
  screen.getByLabelText(uz.admin.library.form.titleLabel) as HTMLInputElement;
const saveBar = () => screen.queryByTestId("save-bar");
const save = () => within(screen.getByTestId("save-bar")).getByRole("button", { name: e.save });

async function setup(book: Partial<AdminBook> = {}) {
  lib.get.mockResolvedValue({ ...BOOK, ...book });
  lib.types.mockResolvedValue([{ id: "t1", name: { uz: "Badiiy" }, is_active: true }]);
  lib.update.mockImplementation(async (_id: string, patch: object) => ({ ...BOOK, ...patch }));
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <QueryClientProvider client={client}>
        <LibraryEditView id="b1" />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
  await screen.findByTestId("library-form");
}

beforeEach(() => {
  vi.clearAllMocks();
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute("open");
  };
});
afterEach(cleanup);

describe("LibraryEditView: bitta forma, bitta «Saqlash»", () => {
  it("o'zgarishsiz — panel yo'q; o'zgarganda son ko'rinadi va saqlanadi", async () => {
    await setup();
    expect(saveBar()).toBeNull();
    fireEvent.change(titleInput(), { target: { value: "Yangi kitob" } });
    expect(await screen.findByText("1 ta o'zgarish saqlanmagan")).toBeTruthy();
    fireEvent.click(save());
    await waitFor(() => expect(lib.update).toHaveBeenCalledTimes(1));
    expect(lib.update.mock.calls[0]![1]).toMatchObject({ title: "Yangi kitob" });
    await waitFor(() => expect(saveBar()).toBeNull());
  });

  it("muqova formada: tanlangan rasm saqlash bilan yuklanadi", async () => {
    await setup();
    const file = new File(["x"], "c.png", { type: "image/png" });
    fireEvent.change(screen.getByTestId("library-cover-input"), { target: { files: [file] } });
    expect(await screen.findByText("1 ta o'zgarish saqlanmagan")).toBeTruthy();
    admin.upload.mockResolvedValue({ path: "covers/c.webp" });
    fireEvent.click(save());
    await waitFor(() => expect(admin.upload).toHaveBeenCalledWith(file, "cover"));
    await waitFor(() =>
      expect(lib.update).toHaveBeenCalledWith("b1", { cover_image: "covers/c.webp" }),
    );
  });

  it("muqova xatosi: ma'lumot saqlanadi, muqova o'zgarish bo'lib qoladi", async () => {
    await setup();
    fireEvent.change(titleInput(), { target: { value: "Yangi" } });
    fireEvent.click(screen.getByRole("button", { name: uz.admin.library.cover.useAuto }));
    lib.update
      .mockImplementationOnce(async (_id: string, patch: object) => ({ ...BOOK, ...patch }))
      .mockRejectedValueOnce(new Error("cover"));
    fireEvent.click(save());
    expect(await screen.findByTestId("cover-failed")).toBeTruthy();
    expect(screen.getByText("1 ta o'zgarish saqlanmagan")).toBeTruthy();
  });

  it("server ma'lumoti yangilansa kiritilgan matn qoladi", async () => {
    await setup();
    fireEvent.change(titleInput(), { target: { value: "Yozilmoqda" } });
    lib.get.mockResolvedValue({ ...BOOK, status: "processing", updated_at: "2026-02-01" });
    await act(async () => {
      await client.invalidateQueries();
    });
    expect(titleInput().value).toBe("Yozilmoqda");
  });

  it("saqlanmagan o'zgarish bor paytda nashr qilib bo'lmaydi", async () => {
    await setup();
    const publish = screen.getByRole("button", {
      name: uz.admin.library.publish.publish,
    }) as HTMLButtonElement;
    expect(publish.disabled).toBe(false);
    fireEvent.change(titleInput(), { target: { value: "X" } });
    await waitFor(() => expect(publish.disabled).toBe(true));
    expect(screen.getByText(e.saveFirst)).toBeTruthy();
  });

  it("havola bosilsa — saqlanmagan o'zgarish haqida tasdiq so'raladi", async () => {
    await setup();
    fireEvent.change(titleInput(), { target: { value: "X" } });
    await screen.findByTestId("save-bar");
    fireEvent.click(screen.getByRole("link", { name: /Kutubxonaga qaytish/ }));
    expect(await screen.findByText(e.leaveTitle)).toBeTruthy();
    expect(router.push).not.toHaveBeenCalled();
  });
});
