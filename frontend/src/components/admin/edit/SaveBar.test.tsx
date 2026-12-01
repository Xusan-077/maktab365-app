// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import { SaveBar } from "./SaveBar";

afterEach(cleanup);

function setup(props: Partial<Parameters<typeof SaveBar>[0]> = {}) {
  const handlers = { onSave: vi.fn(), onReset: vi.fn() };
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <SaveBar count={3} saving={false} {...handlers} {...props} />
    </NextIntlClientProvider>,
  );
  return handlers;
}

describe("SaveBar", () => {
  it("o'zgarish bo'lmasa ko'rinmaydi", () => {
    setup({ count: 0 });
    expect(screen.queryByTestId("save-bar")).toBeNull();
  });

  it("o'zgarishlar sonini va tugmalarni ko'rsatadi", () => {
    const { onSave, onReset } = setup();
    expect(screen.getByText("3 ta o'zgarish saqlanmagan")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Saqlash" }));
    fireEvent.click(screen.getByRole("button", { name: "Bekor qilish" }));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it("Ctrl+S va ⌘+S saqlaydi va brauzer saqlashini to'xtatadi", () => {
    const { onSave } = setup();
    const ctrl = new KeyboardEvent("keydown", { key: "s", ctrlKey: true, cancelable: true });
    window.dispatchEvent(ctrl);
    const meta = new KeyboardEvent("keydown", { key: "S", metaKey: true, cancelable: true });
    window.dispatchEvent(meta);
    expect(onSave).toHaveBeenCalledTimes(2);
    expect(ctrl.defaultPrevented).toBe(true);
  });

  it("saqlanayotganda tugma o'chiq, xato alert sifatida", () => {
    const { onSave } = setup({ saving: true, error: "Server xatosi" });
    const save = screen.getByRole("button", { name: /Saqlash/ }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "s", ctrlKey: true }));
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("Server xatosi");
  });
});
