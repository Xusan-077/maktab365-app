// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import type { SlideLayouts } from "@/lib/presentations/slide-renderer/layout";
import type { PptxTemplate } from "@/lib/template-decks/types";
import { CopyLayoutDialog } from "./CopyLayoutDialog";

const box = { x: 1, y: 2, w: 30, h: 20, visible: true };
const source = {
  id: "a",
  name: "Tarix",
  slide_layouts: { title: { title: box }, plan: { items: box } },
} as unknown as PptxTemplate;

beforeAll(() => {
  Element.prototype.scrollIntoView = () => {};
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

function setup(draft: SlideLayouts) {
  const onApply = vi.fn();
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <CopyLayoutDialog
        open
        onOpenChange={() => {}}
        sources={[source]}
        draft={draft}
        onApply={onApply}
      />
    </NextIntlClientProvider>,
  );
  fireEvent.click(screen.getByRole("combobox"));
  fireEvent.click(screen.getByRole("option", { name: /Tarix/ }));
  return onApply;
}

describe("CopyLayoutDialog", () => {
  it("manbaning sozlangan turlarini ko'rsatadi va hammasini ko'chiradi", () => {
    const onApply = setup({});
    expect(screen.queryByTestId("copy-warning")).toBeNull();
    fireEvent.click(screen.getByTestId("copy-confirm"));
    expect(onApply).toHaveBeenCalledWith(source.slide_layouts, ["title", "plan"]);
  });

  it("mavjud sozlamani ustiga yozishdan ogohlantiradi; tanlanmagan tur ko'chmaydi", () => {
    const onApply = setup({ title: { title: { ...box, x: 50 } } });
    expect(screen.getByTestId("copy-warning").textContent).toContain("title");
    fireEvent.click(screen.getByTestId("copy-type-title"));
    expect(screen.queryByTestId("copy-warning")).toBeNull();
    fireEvent.click(screen.getByTestId("copy-confirm"));
    expect(onApply).toHaveBeenCalledWith(source.slide_layouts, ["plan"]);
  });

  it("hech narsa tanlanmasa tasdiqlash o'chiq", () => {
    setup({});
    fireEvent.click(screen.getByTestId("copy-toggle-all"));
    expect((screen.getByTestId("copy-confirm") as HTMLButtonElement).disabled).toBe(true);
  });
});
