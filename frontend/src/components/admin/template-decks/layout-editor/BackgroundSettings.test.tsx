// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import type { TypeBackground } from "@/lib/presentations/slide-renderer/background";
import { resolveTheme, type HtmlThemeKind } from "@/lib/presentations/slide-renderer/theme";
import { BackgroundSettings } from "./BackgroundSettings";

const kind = (surface: string, background_url: string): HtmlThemeKind => ({
  background_url,
  surface,
  safe_area: { left: 7, top: 9, right: 7, bottom: 9 },
  style: {
    heading_font: "Playfair Display",
    body_font: "Inter",
    text: "1F2937",
    muted: "4B5563",
    accent: "15540D",
    accent2: "249217",
    on_accent: "FFFFFF",
    card: "FFFFFF",
    card_alpha: null,
    card_text: "111111",
    card_muted: "333333",
    tone: "dark",
    heading: "",
    border: null,
    border_pt: 0,
  },
});
const theme = resolveTheme({
  version: 1,
  title: kind("101820", "https://cdn.test/title.webp"),
  content: kind("FFFFFF", "https://cdn.test/content.webp"),
  extra_backgrounds: [
    { id: "slide_3", number: 3, surface: "336699", background_url: "https://cdn.test/s3.webp" },
    { id: "slide_5", number: 5, surface: "AA5522", background_url: "https://cdn.test/s5.webp" },
  ],
});

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
afterEach(cleanup);

function setup(value?: TypeBackground, type = "plan") {
  const onChange = vi.fn();
  const onReset = vi.fn();
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <BackgroundSettings
        type={type}
        value={value}
        theme={theme}
        onChange={onChange}
        onReset={onReset}
        upload={vi.fn()}
      />
    </NextIntlClientProvider>,
  );
  return { onChange, onReset };
}

describe("BackgroundSettings", () => {
  it("fon yo'q — «Shablon foni», odatiy fon tanlangan, tiklash o'chiq", () => {
    setup();
    expect(screen.getByTestId("bg-state").textContent).toBe("Shablon foni");
    expect(screen.getByTestId("bg-template-content").getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByTestId("bg-template-title").getAttribute("aria-pressed")).toBe("false");
    expect((screen.getByTestId("bg-reset") as HTMLButtonElement).disabled).toBe(true);
  });

  it("shablonning boshqa fonini tanlash saqlanadigan qiymat beradi; odatiy fonni tanlash — yozuvni olib tashlaydi", () => {
    const { onChange } = setup();
    fireEvent.click(screen.getByTestId("bg-template-title"));
    expect(onChange).toHaveBeenLastCalledWith({ mode: "template", ref: "title" }, undefined);
    cleanup();
    const second = setup({ mode: "template", ref: "title" });
    fireEvent.click(screen.getByTestId("bg-template-content"));
    expect(second.onChange).toHaveBeenLastCalledWith(undefined, undefined);
  });

  it("shablonning barcha fonlari (titul, oddiy, 3- va 5-slayd) ro'yxatda; tanlansa ref yoziladi", () => {
    const { onChange } = setup();
    const list = screen.getByTestId("bg-template-list");
    expect(list.querySelectorAll("button")).toHaveLength(4);
    expect(screen.getByTestId("bg-template-slide_3").textContent).toContain("3-slayd");
    fireEvent.click(screen.getByTestId("bg-template-slide_5"));
    expect(onChange).toHaveBeenLastCalledWith({ mode: "template", ref: "slide_5" }, undefined);
  });

  it("rang rejimiga o'tish tur foni rangidan boshlanadi", () => {
    const { onChange } = setup();
    fireEvent.click(screen.getByTestId("bg-mode-color"));
    expect(onChange).toHaveBeenCalledWith({ mode: "color", color: "#FFFFFF" }, undefined);
  });

  it("gradient: yo'nalish tugmasi burchakni o'zgartiradi", () => {
    const { onChange } = setup({ mode: "gradient", from: "#000000", to: "#FFFFFF", angle: 180 });
    fireEvent.click(screen.getByTestId("bg-angle-90"));
    expect(onChange).toHaveBeenCalledWith(
      { mode: "gradient", from: "#000000", to: "#FFFFFF", angle: 90 },
      undefined,
    );
  });

  it("rasm rejimi qiymatni o'zgartirmaydi; rasm bo'lsa moslashtirish tanlanadi", () => {
    const { onChange } = setup();
    fireEvent.click(screen.getByTestId("bg-mode-image"));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByTestId("bg-no-image")).toBeTruthy();
    cleanup();
    const withImage = setup({
      mode: "image",
      path: "images/a.webp",
      url: "https://cdn.test/a.webp",
      fit: "cover",
    });
    fireEvent.click(screen.getByTestId("bg-fit-contain"));
    expect(withImage.onChange).toHaveBeenCalledWith(
      expect.objectContaining({ mode: "image", fit: "contain" }),
      undefined,
    );
  });

  it("noto'g'ri turdagi fayl — xato matni, yuklanmaydi", async () => {
    setup();
    fireEvent.click(screen.getByTestId("bg-mode-image"));
    const file = new File(["x"], "a.gif", { type: "image/gif" });
    fireEvent.change(screen.getByTestId("bg-file"), { target: { files: [file] } });
    expect((await screen.findByTestId("bg-error")).textContent).toContain("JPG, PNG yoki WebP");
  });

  it("qoraytirish: sozlanmagan slayderdan qatlam yaratadi, 0% da olib tashlaydi", () => {
    const { onChange } = setup();
    fireEvent.change(screen.getByTestId("bg-overlay"), { target: { value: "35" } });
    // odatiy shablon foni + qatlam — saqlanadigan qiymat
    expect(onChange).toHaveBeenLastCalledWith(
      { mode: "template", ref: "content", overlay: { color: "#000000", opacity: 0.35 } },
      "bg:plan.overlay",
    );
    cleanup();
    const second = setup({
      mode: "template",
      ref: "content",
      overlay: { color: "#000000", opacity: 0.35 },
    });
    fireEvent.change(screen.getByTestId("bg-overlay"), { target: { value: "0" } });
    expect(second.onChange).toHaveBeenLastCalledWith(undefined, "bg:plan.overlay");
  });

  it("«Standartga qaytarish» faqat fon bo'lganda ishlaydi", () => {
    const { onReset } = setup({ mode: "color", color: "#101820" });
    expect(screen.getByTestId("bg-state").textContent).toBe("Maxsus fon");
    fireEvent.click(screen.getByTestId("bg-reset"));
    expect(onReset).toHaveBeenCalledTimes(1);
  });
});
