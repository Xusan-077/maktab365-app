// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";

const pdf = vi.hoisted(() => ({
  state: { doc: null as unknown, error: null as unknown, reload: vi.fn() },
}));
vi.mock("@/components/pdf/usePdfDocument", () => ({ usePresentationPdf: () => pdf.state }));
vi.mock("@/components/pdf/PdfPageCanvas", () => ({
  PdfPageCanvas: ({ pageNumber }: { pageNumber: number }) => (
    <canvas data-testid="thumb-canvas" data-page={pageNumber} />
  ),
}));

import { PdfThumbGrid } from "./PdfThumbGrid";

const t = uz.deckEditor.pdf;

function setup(onOpen = vi.fn()) {
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <PdfThumbGrid src="https://cdn.test/deck.pdf" pageCount={14} onOpen={onOpen} />
    </NextIntlClientProvider>,
  );
  return onOpen;
}

beforeEach(() => {
  pdf.state = { doc: { numPages: 14 }, error: null, reload: vi.fn() };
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

describe("PdfThumbGrid", () => {
  it("12 ta eskiz PDF sahifalaridan chiziladi, qolgani «Yana N ta»", () => {
    const onOpen = setup();
    const thumbs = screen.getAllByTestId("pdf-thumb");
    expect(thumbs).toHaveLength(12);
    expect(screen.getAllByTestId("thumb-canvas").map((item) => item.dataset.page)).toEqual(
      Array.from({ length: 12 }, (_, index) => String(index + 1)),
    );
    fireEvent.click(thumbs[4]!);
    expect(onOpen).toHaveBeenCalledWith(5);
    fireEvent.click(screen.getByText(t.slides.more.replace("{count}", "2")));
    expect(onOpen).toHaveBeenCalledWith(13);
  });

  it("hujjat ochilguncha: skelet plitalar (canvas yo'q)", () => {
    pdf.state = { doc: null, error: null, reload: vi.fn() };
    setup();
    expect(screen.queryAllByTestId("thumb-canvas")).toHaveLength(0);
    expect(screen.queryAllByTestId("pdf-thumb")).toHaveLength(0);
  });

  it("PDF ochilmadi: xabar va «Qayta urinish»", () => {
    const reload = vi.fn();
    pdf.state = { doc: null, error: new Error("x"), reload };
    setup();
    expect(screen.getByRole("alert").textContent).toContain(uz.deck.pdfError);
    fireEvent.click(screen.getByRole("button", { name: uz.deck.retry }));
    expect(reload).toHaveBeenCalled();
  });
});
