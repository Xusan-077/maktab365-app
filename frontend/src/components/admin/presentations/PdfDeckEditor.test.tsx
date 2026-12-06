// @vitest-environment jsdom
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import type { PresentationAdmin } from "@/lib/presentations/editor";
import { mockAdminDeck } from "@/mocks/presentations";
import { stubDialog } from "../games/test-fixtures";

const api = vi.hoisted(() => ({
  get: vi.fn(),
  update: vi.fn(),
  publish: vi.fn(),
  unpublish: vi.fn(),
  remove: vi.fn(),
  uploadPageCover: vi.fn(),
  uploadCover: vi.fn(),
  removeCover: vi.fn(),
}));

vi.mock("@/lib/presentations/admin-api", () => ({
  getPresentationsAdminApi: () => api,
  adminPresentationKeys: {
    all: () => ["admin", "presentations"],
    detail: (id: string) => ["admin", "presentations", "detail", id],
  },
}));
vi.mock("@/components/admin/AdminRoleProvider", () => ({
  useAdminIdentity: () => ({ role: "admin" }),
}));
vi.mock("@/hooks/useToast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@/lib/i18n/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));
const cover = vi.hoisted(() => ({ render: vi.fn() }));
vi.mock("@/lib/pdf/thumbnail", () => ({ renderCover: cover.render }));
// Eskizlar to'ri (pdf.js) — `PdfThumbGrid.test.tsx`; bu yerda faqat unga nima berilishi.
vi.mock("./PdfThumbGrid", () => ({
  PdfThumbGrid: ({
    src,
    pageCount,
    onOpen,
  }: {
    src: string;
    pageCount: number;
    onOpen: (page: number) => void;
  }) => (
    <button
      type="button"
      data-testid="thumb-grid"
      data-src={src}
      data-count={pageCount}
      onClick={() => onOpen(5)}
    />
  ),
}));
vi.mock("./PdfPreviewDialog", () => ({
  PdfPreviewDialog: ({ open, initialPage }: { open: boolean; initialPage?: number }) =>
    open ? <div data-testid="preview-open" data-page={initialPage} /> : null,
}));

import { PdfDeckEditor } from "./PdfDeckEditor";

const t = uz.deckEditor.pdf;
const pdfDeck = (over: Partial<PresentationAdmin> = {}) =>
  mockAdminDeck({
    source: "pdf",
    slides: [],
    slide_count: 14,
    pdf_url: "https://cdn.test/deck.pdf",
    pdf_size: 3 * 1024 * 1024,
    page_cover: true,
    cover_url: "https://cdn.test/cover.webp",
    ...over,
  });

function setup(deck: PresentationAdmin) {
  const client = new QueryClient();
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <QueryClientProvider client={client}>
        <PdfDeckEditor initial={deck} />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  stubDialog();
});
afterEach(cleanup);

describe("PdfDeckEditor", () => {
  it("PDF yuklangan — tayyor: «Slaydlar tayyor» qadami yo'q, keyingi qadam — nashr", () => {
    setup(pdfDeck());
    for (const key of ["file", "cover"]) {
      expect(screen.getByTestId(`pdf-step-${key}`).dataset.state).toBe("done");
    }
    expect(screen.queryByTestId("pdf-step-pages")).toBeNull();
    expect(screen.getByTestId("pdf-step-publish").dataset.state).toBe("todo");
    expect(screen.getByTestId("pdf-next-step").textContent).toBe(t.steps.next.publish);
    const publish = screen.getByRole("button", { name: uz.deckEditor.actions.publish });
    expect((publish as HTMLButtonElement).disabled).toBe(false);
    expect(screen.getByTestId("pdf-download").getAttribute("href")).toBe(
      "https://cdn.test/deck.pdf",
    );
    expect(cover.render).not.toHaveBeenCalled();
  });

  it("eskizlar PDF'dan (pdf.js), bosilgan slayd ko'rgichda ochiladi", async () => {
    setup(pdfDeck());
    const grid = await screen.findByTestId("thumb-grid");
    expect(grid.dataset.src).toBe("https://cdn.test/deck.pdf");
    expect(grid.dataset.count).toBe("14");
    fireEvent.click(grid);
    expect(screen.getByTestId("preview-open").dataset.page).toBe("5");
  });

  it("fayl yo'q: yuklash formasi va keyingi qadam — yuklash; nashr o'chiq", () => {
    setup(pdfDeck({ pdf_url: null, page_cover: false, cover_url: null }));
    expect(screen.getByTestId("pdf-upload-form")).toBeTruthy();
    expect(screen.getByTestId("pdf-next-step").textContent).toBe(t.steps.next.upload);
    expect(screen.queryByTestId("pdf-download")).toBeNull();
    expect(screen.queryByTestId("thumb-grid")).toBeNull();
    const publish = screen.getByRole("button", { name: uz.deckEditor.actions.publish });
    expect((publish as HTMLButtonElement).disabled).toBe(true);
    expect(cover.render).not.toHaveBeenCalled();
  });

  it("avtomatik muqova yo'q: 1-sahifa brauzerda chizilib yuklanadi (bir marta)", async () => {
    const file = new File(["x"], "cover.webp", { type: "image/webp" });
    cover.render.mockResolvedValue(file);
    api.uploadPageCover.mockResolvedValue(
      pdfDeck({ page_cover: true, cover_url: "https://cdn.test/auto.webp" }),
    );
    setup(pdfDeck({ page_cover: false, cover_url: null }));
    await waitFor(() => expect(api.uploadPageCover).toHaveBeenCalledWith(pdfDeck().id, file));
    expect(cover.render).toHaveBeenCalledWith({ url: "https://cdn.test/deck.pdf" });
    expect(
      ((await screen.findByTestId("pdf-cover-image")) as HTMLImageElement).getAttribute("src"),
    ).toBe("https://cdn.test/auto.webp");
    expect(cover.render).toHaveBeenCalledTimes(1);
  });

  it("muqova chizilmasa ham sahifa ishlayveradi", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    cover.render.mockRejectedValue(new Error("pdf"));
    setup(pdfDeck({ page_cover: false, cover_url: null }));
    await waitFor(() => expect(warn).toHaveBeenCalled());
    expect(api.uploadPageCover).not.toHaveBeenCalled();
    expect(screen.getByTestId("pdf-step-cover").dataset.state).toBe("todo");
    warn.mockRestore();
  });

  it("almashtirish formasi faqat so'ralganda ochiladi", () => {
    setup(pdfDeck());
    expect(screen.queryByTestId("pdf-upload-form")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: t.slides.replace }));
    expect(screen.getByTestId("pdf-upload-form")).toBeTruthy();
  });
});
