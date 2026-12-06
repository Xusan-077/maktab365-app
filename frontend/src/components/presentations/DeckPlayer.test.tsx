// @vitest-environment jsdom
import type { ImgHTMLAttributes, ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import { MOCK_DECK } from "@/mocks/presentations";

const nav = vi.hoisted(() => ({
  params: new URLSearchParams(),
  replace: vi.fn(),
  push: vi.fn(),
}));
const auth = vi.hoisted(() => ({ signedIn: false }));
const api = vi.hoisted(() => ({
  topicPresentation: vi.fn(),
  progress: vi.fn(),
  saveProgress: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useSearchParams: () => nav.params }));
vi.mock("next/image", () => ({
  default: ({
    fill,
    unoptimized,
    ...props
  }: ImgHTMLAttributes<HTMLImageElement> & { fill?: boolean; unoptimized?: boolean }) => {
    void fill;
    void unoptimized;
    // eslint-disable-next-line @next/next/no-img-element
    return <img {...props} alt={props.alt ?? ""} />;
  },
}));
vi.mock("@/lib/i18n/navigation", () => ({
  usePathname: () => "/darsliklar/9/algebra-9/taqdimot/t1",
  useRouter: () => ({ replace: nav.replace, push: nav.push }),
  Link: ({ href, children, ...props }: { href: string; children: ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));
vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    status: auth.signedIn ? "authenticated" : "unauthenticated",
    signedIn: auth.signedIn,
    sessionUser: null,
  }),
}));
vi.mock("@/lib/presentations/api", () => ({ getPresentationsApi: () => api }));

import { DeckPlayer } from "./DeckPlayer";

function setup(query = "") {
  nav.params = new URLSearchParams(query);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <QueryClientProvider client={client}>
        <DeckPlayer
          chapterId="t1"
          topicTitle="Kvadrat tenglama"
          bookTitle="Algebra 9"
          backHref="/darsliklar/9/algebra-9/oqish?page=40"
        />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

const position = async () => (await screen.findByTestId("deck-position")).textContent;
const replacedSlides = () =>
  nav.replace.mock.calls.map(([url]) =>
    new URL(url as string, "http://x").searchParams.get("slayd"),
  );

beforeEach(() => {
  vi.clearAllMocks();
  auth.signedIn = false;
  api.topicPresentation.mockResolvedValue(MOCK_DECK);
  api.progress.mockResolvedValue(null);
  api.saveProgress.mockImplementation(async (id: string, body: { last_slide: number }) => ({
    presentation_id: id,
    completed_slides: [],
    quiz_scores: {},
    updated_at: "2026-12-03T00:00:00Z",
    ...body,
  }));
});
afterEach(cleanup);

describe("DeckPlayer", () => {
  it("1-slayddan ochiladi, tema va segmentlar to'g'ri", async () => {
    setup();
    expect(await position()).toContain(`1 / ${MOCK_DECK.slides.length}`);
    expect(screen.getByTestId("deck-player").dataset.deckTheme).toBe("math");
    expect(screen.getByTestId("deck-segments").children).toHaveLength(MOCK_DECK.slides.length);
    expect(screen.getByRole("heading", { level: 2, name: /Kvadrat tenglama/ })).toBeTruthy();
  });

  it("?slayd=3 bo'yicha; → / Space keyingisi, ← oldingisi (URL'ga yoziladi)", async () => {
    setup("slayd=3");
    expect(await position()).toContain(`3 / ${MOCK_DECK.slides.length}`);
    fireEvent.keyDown(window, { key: "ArrowRight" });
    fireEvent.keyDown(window, { key: " " });
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(replacedSlides()).toEqual(["4", "5", "4"]);
    fireEvent.keyDown(window, { key: "End" });
    expect(replacedSlides().at(-1)).toBe(String(MOCK_DECK.slides.length));
  });

  it("slayder ustida strelkalar slaydni almashtirmaydi", async () => {
    setup("slayd=8");
    const sliders = await screen.findAllByRole("slider");
    fireEvent.keyDown(sliders[0]!, { key: "ArrowRight" });
    expect(nav.replace).not.toHaveBeenCalled();
  });

  it("Esc — o'qish oynasiga qaytaradi", async () => {
    setup();
    await position();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(nav.push).toHaveBeenCalledWith("/darsliklar/9/algebra-9/oqish?page=40");
  });

  it("prezentatsiya yo'q — bo'sh holat va qaytish havolasi", async () => {
    api.topicPresentation.mockResolvedValue(null);
    setup();
    expect((await screen.findByRole("alert")).textContent).toContain(uz.deck.empty);
  });

  it("PDF taqdimot: faqat sahifa rasmlari ko'rsatiladi (PDF fayl yo'q), ←/→ almashtiradi", async () => {
    const pages = [1, 2, 3].map((n) => ({
      url: `https://cdn.test/presentations/p/00${n}.webp`,
      width: 1920,
      height: 1080,
    }));
    api.topicPresentation.mockResolvedValue({
      ...MOCK_DECK,
      source: "pdf",
      slides: [],
      slide_count: 3,
      pages,
    });
    setup();
    const image = (await screen.findByTestId("pdf-deck-image")) as HTMLImageElement;
    expect(image.src).toBe(pages[0]!.url);
    expect(screen.getByTestId("pdf-deck-position").textContent).toContain("1 / 3");
    fireEvent.keyDown(window, { key: "ArrowRight" });
    await waitFor(() =>
      expect((screen.getByTestId("pdf-deck-image") as HTMLImageElement).src).toBe(pages[1]!.url),
    );
    expect(document.querySelector("canvas")).toBeNull();
  });

  it("PDF slaydlari hali tayyorlanmagan — «tayyorlanmoqda», tayyor bo'lgach o'zi ochiladi", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const preparing = {
      ...MOCK_DECK,
      source: "pdf" as const,
      slides: [],
      slide_count: 2,
      pages: [],
    };
    const ready = {
      ...preparing,
      pages: [{ url: "https://cdn.test/p/001.webp", width: 1920, height: 1080 }],
    };
    api.topicPresentation.mockResolvedValueOnce(preparing).mockResolvedValue(ready);
    setup();
    expect((await screen.findByTestId("deck-preparing")).textContent).toContain(uz.deck.preparing);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4500);
    });
    expect(await screen.findByTestId("pdf-deck-image")).toBeTruthy();
    vi.useRealTimers();
  });

  it("qoralama (staff) belgisi", async () => {
    api.topicPresentation.mockResolvedValue({ ...MOCK_DECK, status: "draft" });
    setup();
    expect(await screen.findByTestId("deck-draft")).toBeTruthy();
  });

  it("kirgan foydalanuvchi: saqlangan slayddan davom etadi va jarayon yoziladi", async () => {
    auth.signedIn = true;
    api.progress.mockResolvedValue({
      presentation_id: MOCK_DECK.id,
      last_slide: 4,
      completed_slides: ["kirish"],
      quiz_scores: {},
      updated_at: "2026-12-02T00:00:00Z",
    });
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      setup();
      await waitFor(async () =>
        expect(await position()).toContain(`5 / ${MOCK_DECK.slides.length}`),
      );
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000);
      });
      expect(api.saveProgress).toHaveBeenCalledWith(
        MOCK_DECK.id,
        expect.objectContaining({ last_slide: 4, completed_slides: ["kirish", "rasm"] }),
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("mehmon: jarayon so'ralmaydi va yozilmaydi", async () => {
    setup();
    await position();
    await new Promise((resolve) => setTimeout(resolve, 900));
    expect(api.progress).not.toHaveBeenCalled();
    expect(api.saveProgress).not.toHaveBeenCalled();
  });
});
