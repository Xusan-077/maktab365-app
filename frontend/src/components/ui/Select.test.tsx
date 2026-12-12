// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import { Select } from "./Select";

const OPTIONS = Array.from({ length: 6 }, (_, i) => ({
  value: String(i + 1),
  label: `Variant ${i + 1}`,
}));

function Harness() {
  const [value, setValue] = useState("2");
  return (
    <NextIntlClientProvider locale="uz" messages={uz}>
      <Select label="Fan" options={OPTIONS} value={value} onChange={setValue} />
    </NextIntlClientProvider>
  );
}

beforeEach(() => {
  // Desktop: popup tugma ostida (pastki sheet emas).
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
    callback(0);
    return 1;
  });
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Select: ro'yxat aylanadi", () => {
  it("ro'yxatning o'z scroll'i tanlangan variantni qayta ko'rsatmaydi (ro'yxat orqaga sakramaydi)", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("combobox", { name: "Fan" }));
    const list = screen.getByRole("listbox");
    const scrollIntoView = vi.mocked(Element.prototype.scrollIntoView);
    scrollIntoView.mockClear();

    act(() => {
      list.dispatchEvent(new Event("scroll"));
    });

    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});
