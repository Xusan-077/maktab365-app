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
  renderPdf: vi.fn(),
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
vi.mock("./PdfPreviewDialog", () => ({
  PdfPreviewDialog: ({ open, initialPage }: { open: boolean; initialPage?: number }) =>
    open ? <div data-testid="preview-open" data-page={initialPage} /> : null,
}));

import { PdfDeckEditor } from "./PdfDeckEditor";

const t = uz.deckEditor.pdf;
const PAGES = Array.from({ length: 14 }, (_, index) => ({
  url: `https://cdn.test/p/${index + 1}.webp`,
  width: 1920,
  height: 1080,
}));

const pdfDeck = (over: Partial<PresentationAdmin> = {}) =>
  mockAdminDeck({
    source: "pdf",
    slides: [],
    slide_count: PAGES.length,
    pdf_url: "https://cdn.test/deck.pdf",
    pdf_size: 3 * 1024 * 1024,
    conversion_status: "ready",
    conversion_progress: 100,
    pages: PAGES,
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
  it("tayyor taqdimot: hamma qadam bajarilgan, keyingi qadam — nashr", () => {
    setup(pdfDeck());
    for (const key of ["file", "pages", "cover"]) {
      expect(screen.getByTestId(`pdf-step-${key}`).dataset.state).toBe("done");
    }
    expect(screen.getByTestId("pdf-step-publish").dataset.state).toBe("todo");
    expect(screen.getByTestId("pdf-next-step").textContent).toBe(t.steps.next.publish);
    expect(screen.getByTestId("pdf-download").getAttribute("href")).toBe(
      "https://cdn.test/deck.pdf",
    );
  });

  it("eskizlar: 12 tasi ko'rinadi, bosilgan slayd ko'rgichda ochiladi", () => {
    setup(pdfDeck());
    const thumbs = screen.getAllByTestId("pdf-thumb");
    expect(thumbs).toHaveLength(12);
    expect(screen.getByText(t.slides.more.replace("{count}", "2"))).toBeTruthy();
    fireEvent.click(thumbs[4]!);
    expect(screen.getByTestId("preview-open").dataset.page).toBe("5");
  });

  it("fayl yo'q: yuklash formasi va keyingi qadam — yuklash; nashr o'chiq", () => {
    setup(pdfDeck({ pdf_url: null, pages: [], conversion_status: "none", cover_url: null }));
    expect(screen.getByTestId("pdf-upload-form")).toBeTruthy();
    expect(screen.getByTestId("pdf-next-step").textContent).toBe(t.steps.next.upload);
    expect(screen.queryByTestId("pdf-download")).toBeNull();
    const publish = screen.getByRole("button", { name: uz.deckEditor.actions.publish });
    expect((publish as HTMLButtonElement).disabled).toBe(true);
  });

  it("tayyorlanmoqda: progress va kutish maslahati, so'ng polling natijani qabul qiladi", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    api.get.mockResolvedValue(pdfDeck());
    setup(pdfDeck({ conversion_status: "processing", conversion_progress: 40, pages: [] }));
    expect(screen.getByTestId("pdf-step-pages").dataset.state).toBe("active");
    expect(screen.getByTestId("pdf-next-step").textContent).toBe(t.steps.next.wait);
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("40");
    await vi.advanceTimersByTimeAsync(3000);
    await waitFor(() => expect(screen.getAllByTestId("pdf-thumb")).toHaveLength(12));
    vi.useRealTimers();
  });

  it("xato: qayta tayyorlash tugmasi", async () => {
    api.renderPdf.mockResolvedValue(
      pdfDeck({ conversion_status: "queued", conversion_progress: 0, pages: [] }),
    );
    setup(pdfDeck({ conversion_status: "failed", pages: [] }));
    expect(screen.getByTestId("pdf-step-pages").dataset.state).toBe("error");
    fireEvent.click(screen.getByRole("button", { name: t.render.retry }));
    await waitFor(() => expect(api.renderPdf).toHaveBeenCalledWith(pdfDeck().id));
    expect(await screen.findByText(t.render.queued)).toBeTruthy();
  });

  it("almashtirish formasi faqat so'ralganda ochiladi", () => {
    setup(pdfDeck());
    expect(screen.queryByTestId("pdf-upload-form")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: t.slides.replace }));
    expect(screen.getByTestId("pdf-upload-form")).toBeTruthy();
  });
});
