// @vitest-environment jsdom
import { useEffect, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";

const pdf = vi.hoisted(() => ({
  state: { doc: null as unknown, error: null as unknown, reload: vi.fn() },
  request: vi.fn(),
  clear: vi.fn(),
  push: vi.fn(),
}));

vi.mock("@/components/pdf/usePdfDocument", () => ({
  usePresentationPdf: () => pdf.state,
}));
// Canvas'ni pdf.js chizadi (jsdom'da yo'q): bet raqami va «chizildi» hodisasi yetarli.
vi.mock("@/components/pdf/PdfPageCanvas", () => ({
  PdfPageCanvas: ({
    pageNumber,
    current,
    onRendered,
  }: {
    pageNumber: number;
    current?: boolean;
    onRendered?: () => void;
  }) => {
    useEffect(() => onRendered?.(), [pageNumber, onRendered]);
    return (
      <canvas data-testid="pdf-canvas" data-page={pageNumber} data-current={current || undefined} />
    );
  },
  canvasRenderScale: () => ({ scale: 1, ratio: 2, css: { width: 800, height: 450 } }),
  poolScale: (scale: number, ratio: number) => scale * ratio,
}));
vi.mock("@/lib/pdf/render-pool", () => ({
  PageRenderPool: class {
    request = pdf.request;
    clear = pdf.clear;
  },
}));
vi.mock("@/lib/i18n/navigation", () => ({
  useRouter: () => ({ push: pdf.push }),
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { PdfDeckViewer } from "./PdfDeckViewer";

const t = uz.deck;
const SRC = "https://cdn.test/presentations/p/deck.pdf";

const fakeDoc = (numPages: number) => ({
  numPages,
  getPage: vi.fn(async () => ({ getViewport: () => ({ width: 960, height: 540 }) })),
});

function setup(props: Partial<Parameters<typeof PdfDeckViewer>[0]> = {}) {
  return render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <PdfDeckViewer
        src={SRC}
        pageCount={5}
        title="14-mavzu"
        backHref="/oqish?page=40"
        {...props}
      />
    </NextIntlClientProvider>,
  );
}

const position = () => screen.getByTestId("pdf-deck-position").textContent;
const shown = () =>
  (screen.getAllByTestId("pdf-canvas").find((item) => item.dataset.current) as HTMLElement).dataset
    .page;

beforeEach(() => {
  vi.clearAllMocks();
  pdf.state = { doc: fakeDoc(5), error: null, reload: vi.fn() };
  pdf.request.mockImplementation(() => ({ promise: Promise.resolve(), cancel: vi.fn() }));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private readonly callback: ResizeObserverCallback) {}
      observe() {
        this.callback(
          [{ contentRect: { width: 800, height: 450 } } as ResizeObserverEntry],
          this as unknown as ResizeObserver,
        );
      }
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(private readonly callback: IntersectionObserverCallback) {}
      observe() {
        this.callback(
          [{ isIntersecting: true } as IntersectionObserverEntry],
          this as unknown as IntersectionObserver,
        );
      }
      disconnect() {}
    },
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("PdfDeckViewer", () => {
  it("birinchi sahifa darrov chiziladi, kutish/xato holati yo'q", async () => {
    setup();
    expect(shown()).toBe("1");
    expect(position()).toContain("1 / 5");
    await waitFor(() => expect(screen.queryByTestId("pdf-deck-loading")).toBeNull());
    expect(screen.queryByTestId("pdf-deck-error")).toBeNull();
    expect(screen.queryByText(t.backToBook)).toBeNull();
  });

  it("hujjat ochilguncha: skelet va serverdagi sahifalar soni", () => {
    pdf.state = { doc: null, error: null, reload: vi.fn() };
    setup({ pageCount: 7 });
    expect(screen.getByTestId("pdf-deck-loading")).toBeTruthy();
    expect(position()).toContain("1 / 7");
  });

  it("qo'shni ±2 sahifa joriy chizilgandan keyin oldindan keshga chiziladi", async () => {
    setup({ initialPage: 3 });
    await waitFor(() => expect(pdf.request).toHaveBeenCalledTimes(4));
    const pages = pdf.request.mock.calls.map(([page, , priority]) => [page, priority]);
    expect(pages).toEqual([
      [4, 1],
      [2, 1],
      [5, 2],
      [1, 2],
    ]);
    // Kesh kaliti joriy bet bilan bir xil masshtabda (CSS × piksel zichligi).
    expect(pdf.request.mock.calls[0]![1]).toBe(2);
  });

  it("klaviatura: → / End / ←, chekkalarda tugmalar o'chiq", async () => {
    setup();
    expect((screen.getByTestId("pdf-deck-prev") as HTMLButtonElement).disabled).toBe(true);
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(shown()).toBe("2");
    fireEvent.keyDown(window, { key: "End" });
    expect(position()).toContain("5 / 5");
    expect((screen.getByTestId("pdf-deck-next") as HTMLButtonElement).disabled).toBe(true);
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(shown()).toBe("4");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(pdf.push).toHaveBeenCalledWith("/oqish?page=40");
  });

  it("eskizlar paneli: barcha sahifalar, bosilgani ochiladi", async () => {
    setup();
    fireEvent.click(screen.getByTestId("pdf-deck-thumbs-toggle"));
    const thumbs = screen.getAllByTestId("pdf-deck-thumb");
    expect(thumbs).toHaveLength(5);
    expect(thumbs[0]!.getAttribute("aria-current")).toBe("true");
    fireEvent.click(thumbs[3]!);
    expect(position()).toContain("4 / 5");
    expect(thumbs[3]!.getAttribute("aria-current")).toBe("true");
  });

  it("PDF yuklanmadi: aniq xabar, «Qayta urinish» va «Darslikka qaytish»", () => {
    const reload = vi.fn();
    pdf.state = { doc: null, error: new Error("network"), reload };
    setup();
    expect(screen.getByRole("alert").textContent).toContain(t.pdfError);
    fireEvent.click(screen.getByTestId("pdf-deck-retry"));
    expect(reload).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("pdf-deck-error-back").getAttribute("href")).toBe("/oqish?page=40");
  });
});
