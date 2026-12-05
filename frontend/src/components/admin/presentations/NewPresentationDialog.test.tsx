// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import { ApiError } from "@/lib/api/types";
import { stubDialog } from "../games/test-fixtures";

const api = vi.hoisted(() => ({
  create: vi.fn(),
  list: vi.fn(),
  topicPresentation: vi.fn(),
  pdfBooks: vi.fn(),
  pdfBook: vi.fn(),
}));
const push = vi.hoisted(() => vi.fn());

vi.mock("@/lib/presentations/admin-api", () => ({
  adminPresentationKeys: { all: () => ["admin", "presentations"] },
  getPresentationsAdminApi: () => ({ create: api.create, list: api.list }),
}));
vi.mock("@/lib/presentations/api", () => ({
  getPresentationsApi: () => ({ topicPresentation: api.topicPresentation }),
}));
vi.mock("@/lib/admin/queries", () => ({
  adminKeys: { gameTopicsAll: () => ["admin", "game-topics"] },
  adminQueries: {
    pdfBooks: (params: object) => ({
      queryKey: ["admin", "pdf-books", params],
      queryFn: () => api.pdfBooks(params),
    }),
    pdfBook: (id: string) => ({
      queryKey: ["admin", "pdf-book", id],
      queryFn: () => api.pdfBook(id),
    }),
  },
}));
vi.mock("@/lib/i18n/navigation", () => ({ useRouter: () => ({ push }) }));

import { NewPresentationDialog } from "./NewPresentationDialog";

const t = uz.deckEditor.create;

async function pickTopic() {
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <NewPresentationDialog open onOpenChange={() => {}} returnTo="/admin/taqdimotlar?sinf=9" />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "9" }));
  fireEvent.click(await screen.findByRole("button", { name: /Algebra 9/ }));
  return screen.findByRole("button", { name: /Kvadrat tenglama/ });
}

beforeEach(() => {
  vi.clearAllMocks();
  stubDialog();
  api.pdfBooks.mockResolvedValue({
    count: 1,
    results: [{ id: "b1", title: { uz: "Algebra 9" }, cover_url: null }],
  });
  api.pdfBook.mockResolvedValue({
    id: "b1",
    chapters: [
      { id: "c1", title: "Kvadrat tenglama", page: 3, children: [] },
      { id: "c2", title: "Parabola", page: 9, children: [] },
    ],
  });
  api.list.mockResolvedValue({ count: 1, results: [{ chapter_id: "c2", status: "published" }] });
});
afterEach(cleanup);

describe("NewPresentationDialog", () => {
  it("mavzu tanlansa shablon qoralama yaratiladi va muharrir ochiladi", async () => {
    api.create.mockResolvedValue({ id: "p1" });
    fireEvent.click(await pickTopic());
    await waitFor(() =>
      expect(api.create).toHaveBeenCalledWith({
        chapter_id: "c1",
        title: "Kvadrat tenglama",
        source: "template",
      }),
    );
    expect(push).toHaveBeenCalledWith(
      `/admin/taqdimotlar/p1?qaytish=${encodeURIComponent("/admin/taqdimotlar?sinf=9")}`,
    );
    expect(api.list).toHaveBeenCalledWith({ book: "b1" }, 100);
  });

  it("taqdimoti bor mavzu belgilanadi; tanlansa mavjudi ochiladi", async () => {
    await pickTopic();
    const existing = screen.getByRole("button", { name: /Parabola/ });
    await waitFor(() => expect(existing.textContent).toContain(t.existsPublished));
    api.create.mockRejectedValue(new ApiError("", 409, { code: "presentation_exists" }));
    api.topicPresentation.mockResolvedValue({ id: "p2" });
    fireEvent.click(existing);
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith(expect.stringMatching(/^\/admin\/taqdimotlar\/p2\?/)),
    );
  });

  it("xato bo'lsa xabar ko'rsatiladi", async () => {
    api.create.mockRejectedValue(new Error("x"));
    fireEvent.click(await pickTopic());
    expect((await screen.findByRole("alert")).textContent).toBe(t.failed);
    expect(push).not.toHaveBeenCalled();
  });
});
