// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import type { PptxTemplate } from "@/lib/template-decks/types";
import { RefillLayoutDialog } from "./RefillLayoutDialog";

const box = { x: 1, y: 2, w: 30, h: 20, visible: true };
const base = {
  id: "base",
  name: "Tarix",
  is_base_layout: true,
  slide_layouts: { title: { title: box } },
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

function setup(over: { hasLayout?: boolean; dirty?: boolean; defaultSource?: string }) {
  const onConfirm = vi.fn();
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <RefillLayoutDialog
        open
        onOpenChange={() => {}}
        sources={[base]}
        defaultSource={over.defaultSource ?? "base"}
        hasLayout={over.hasLayout ?? false}
        dirty={over.dirty ?? false}
        pending={false}
        onConfirm={onConfirm}
      />
    </NextIntlClientProvider>,
  );
  return onConfirm;
}

describe("RefillLayoutDialog", () => {
  it("asosiy shablon oldindan tanlangan; tasdiqlansa manba yuboriladi", () => {
    const onConfirm = setup({});
    expect(screen.queryByTestId("refill-warning")).toBeNull();
    fireEvent.click(screen.getByTestId("refill-confirm"));
    expect(onConfirm).toHaveBeenCalledWith("base");
  });

  it("joriy maket yoki saqlanmagan o'zgarish bo'lsa ustiga yozishdan ogohlantiradi", () => {
    setup({ hasLayout: true });
    expect(screen.getByTestId("refill-warning")).toBeTruthy();
  });

  it("manba tanlanmagan bo'lsa tasdiqlash o'chiq", () => {
    setup({ defaultSource: "" });
    expect((screen.getByTestId("refill-confirm") as HTMLButtonElement).disabled).toBe(true);
  });
});
