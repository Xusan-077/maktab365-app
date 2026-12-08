// @vitest-environment jsdom
import type { ReactNode } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import type { HtmlThemeKind } from "@/lib/presentations/slide-renderer/theme";

const kind = (text: string): HtmlThemeKind => ({
  background_url: "https://cdn.test/bg.webp",
  surface: "FFFFFF",
  safe_area: { left: 7, top: 9, right: 7, bottom: 9 },
  style: {
    heading_font: "Playfair Display",
    body_font: "Inter",
    text,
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
const edges = { left: 7, top: 9, right: 7, bottom: 9 };
const template = {
  id: "t1",
  name: "Biologiya",
  kind: "design",
  deck_count: 0,
  font_choices: ["Inter", "Montserrat"],
  design: {
    mode: "layouts",
    title_slide: null,
    content_slide: null,
    slide_count: 0,
    safe_area: { title: edges, content: edges },
    text_tone: { title: "dark", content: "dark" },
    accent: "15540D",
    heading_font: null,
    body_font: null,
    colors: { title: {}, content: {} },
    border_width: 0,
  },
  // Oddiy slaydda oq matn oq fonda — kontrast yetmaydi; titul joyida.
  html_theme: { version: 1, title: kind("1F2937"), content: kind("FFFFFF") },
};
const sample = (type: string, extra: object) => ({ type, sample: { type, ...extra } });
const types = {
  types: [
    sample("title", { title: "Hujayra" }),
    sample("plan", { items: ["Kirish"] }),
    sample("cards_4", { title: "Organoidlar", items: [{ title: "Yadro", text: "Boshqaradi" }] }),
    sample("timeline", { title: "Sanalar", events: [{ date: "1665", text: "Guk" }] }),
    sample("summary", { items: ["Xulosa"] }),
    sample("quiz", { questions: ["?"] }),
    sample("table", { title: "Jadval" }),
  ],
};
const previewTemplateTheme = vi.fn(async () => ({
  version: 1,
  title: kind("1F2937"),
  content: kind("1F2937"),
}));

vi.mock("@/lib/template-decks/admin-api", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getTemplateDecksAdminApi: () => ({
    listTemplates: async () => [template],
    slideTypes: async () => types,
    previewTemplateTheme,
  }),
}));
vi.mock("@/hooks/useToast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/lib/i18n/navigation", () => ({
  Link: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock("@/components/presentations/slide-renderer/fonts", () => ({
  fontStack: (name: string) => `"${name}", sans-serif`,
}));

import { TemplatePreviewView } from "./TemplatePreviewView";

beforeAll(() => {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
afterEach(cleanup);

function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="uz" messages={uz}>
        <TemplatePreviewView />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

describe("TemplatePreviewView", () => {
  it("renderer biladigan har type — bitta ro'yxatda, kontrasti past slayd qizil", async () => {
    show();
    const cards = await screen.findAllByTestId("preview-slide");
    expect(cards.map((card) => card.dataset.type)).toEqual([
      "title",
      "plan",
      "cards_4",
      "timeline",
      "summary",
      "quiz",
      "title", // oxirida yakuniy slayd
    ]);
    expect(cards.at(-1)?.textContent).toContain("E'tiboringiz uchun rahmat!");
    const bad = cards.filter((card) => card.dataset.problem).map((card) => card.dataset.type);
    expect(bad).toEqual(["plan", "cards_4", "timeline", "summary", "quiz"]);
    expect(screen.getByTestId("preview-summary").textContent).toContain("5 / 7");
    expect((screen.getByTestId("preview-save") as HTMLButtonElement).disabled).toBe(true);
  });

  it("sozlama o'zgarsa — saqlanmasdan ko'rik so'raladi va hamma slaydga qo'llanadi", async () => {
    show();
    await screen.findAllByTestId("preview-slide");
    fireEvent.change(screen.getByTestId("design-content-top"), { target: { value: "20" } });
    await waitFor(() => expect(previewTemplateTheme).toHaveBeenCalledTimes(1));
    const [id, patch] = previewTemplateTheme.mock.calls[0] as unknown as [
      string,
      Record<string, unknown>,
    ];
    expect(id).toBe("t1");
    expect(patch).not.toHaveProperty("title_slide");
    expect((patch.safe_area as { content: { top: number } }).content.top).toBe(20);
    await waitFor(() =>
      expect(screen.getByTestId("preview-summary").textContent).toContain("Hamma slayd joyida"),
    );
    expect((screen.getByTestId("preview-save") as HTMLButtonElement).disabled).toBe(false);
  });
});
