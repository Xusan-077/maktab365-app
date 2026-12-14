// @vitest-environment jsdom
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import type { PresentationCard } from "@/lib/presentations/catalog";

const api = vi.hoisted(() => ({ list: vi.fn(), facets: vi.fn() }));
const router = vi.hoisted(() => ({ replace: vi.fn() }));
const search = vi.hoisted(() => ({ value: "" }));

vi.mock("@/lib/presentations/catalog-api", () => ({
  presentationCatalogQueries: {
    list: (filters: object) => ({
      queryKey: ["catalog", "list", filters],
      queryFn: ({ pageParam }: { pageParam: number }) => api.list(filters, pageParam),
      initialPageParam: 1,
      getNextPageParam: (last: { next: string | null }, pages: unknown[]) =>
        last.next ? pages.length + 1 : undefined,
    }),
    facets: (filters: object) => ({
      queryKey: ["catalog", "facets", filters],
      queryFn: () => api.facets(filters),
    }),
  },
}));
vi.mock("@/lib/i18n/navigation", () => ({
  useRouter: () => router,
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(search.value) }));

import { PresentationsCatalogView, SEARCH_DEBOUNCE_MS } from "./PresentationsCatalogView";

const t = uz.presentationsCatalog;

const card = (over: Partial<PresentationCard> = {}): PresentationCard => ({
  id: "p1",
  title: "Kvadrat tenglama",
  topic: "Kvadrat tenglama",
  chapter_id: "c1",
  chapter_title: "Kvadrat tenglama",
  book: {
    id: "b1",
    slug: "9-sinf-algebra",
    grade: 9,
    title: { uz: "Algebra 9" },
    subject: { slug: "algebra", title: { uz: "Algebra" } },
  },
  subject: "algebra",
  subject_title: { uz: "Algebra" },
  theme: "math",
  grade: 9,
  pptx_template: null,
  slide_count: 13,
  summary: "**Diskriminant**ni topamiz",
  slide_types: ["title", "graph", "quiz", "goodbye"],
  interactive_count: 2,
  quiz_questions: 4,
  source: "template",
  cover_url: null,
  updated_at: "2026-12-03T00:00:00Z",
  ...over,
});

const FACETS = {
  total: 3,
  grades: [
    { grade: 6, count: 1 },
    { grade: 9, count: 2 },
  ],
  subjects: [
    { slug: "algebra", title: { uz: "Algebra" }, count: 2 },
    { slug: "biologiya", title: { uz: "Biologiya" }, count: 1 },
  ],
};

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <QueryClientProvider client={client}>
        <PresentationsCatalogView />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  search.value = "";
  api.facets.mockResolvedValue(FACETS);
  api.list.mockResolvedValue({ count: 1, next: null, previous: null, results: [card()] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("PresentationsCatalogView", () => {
  it("karta pleerga olib boradi va mazmunini ko'rsatadi", async () => {
    setup();
    const link = await screen.findByTestId("presentation-card");
    expect(link.getAttribute("href")).toBe("/textbooks/9/9-sinf-algebra/presentation/c1");
    expect(link.textContent).toContain("9-sinf · Algebra");
    expect(link.textContent).toContain("Diskriminantni topamiz");
    expect(link.textContent).toContain("13 slayd");
    expect(link.textContent).toContain("4 savol");
    expect(link.textContent).toContain(t.types.graph);
    expect(screen.getByText("1 ta taqdimot")).toBeTruthy();
  });

  it("sinf va fan chiplari — faqat taqdimoti borlari, soni bilan; bosilsa URL o'zgaradi", async () => {
    setup();
    const grades = await screen.findByRole("group", { name: t.gradeLabel });
    const nine = await within(grades).findByRole("button", { name: /9-sinf/ });
    expect(nine.textContent).toContain("2");
    expect(within(grades).queryByRole("button", { name: /5-sinf/ })).toBeNull();
    fireEvent.click(nine);
    expect(router.replace).toHaveBeenLastCalledWith("/presentations?sinf=9", { scroll: false });

    const subjects = screen.getByRole("group", { name: t.subjectLabel });
    fireEvent.click(within(subjects).getByRole("button", { name: /Biologiya/ }));
    expect(router.replace).toHaveBeenLastCalledWith("/presentations?fan=biologiya", {
      scroll: false,
    });
  });

  it("tanlangan filtr: chip bosilgan, belgisi olib tashlanadi, «tozalash»", async () => {
    search.value = "sinf=9&fan=algebra";
    setup();
    const grades = await screen.findByRole("group", { name: t.gradeLabel });
    expect(
      within(grades)
        .getByRole("button", { name: /9-sinf/ })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    expect(api.list).toHaveBeenCalledWith({ grade: 9, subject: "algebra" }, 1);
    fireEvent.click(
      await screen.findByRole("button", { name: t.removeFilter.replace("{name}", "Algebra") }),
    );
    expect(router.replace).toHaveBeenLastCalledWith("/presentations?sinf=9", { scroll: false });
    fireEvent.click(screen.getAllByRole("button", { name: t.clearAll })[0]!);
    expect(router.replace).toHaveBeenLastCalledWith("/presentations", { scroll: false });
  });

  it("qidiruv kechikish bilan URL'ga yoziladi", async () => {
    setup();
    await screen.findByTestId("presentation-card");
    vi.useFakeTimers();
    fireEvent.change(screen.getByRole("searchbox", { name: t.search }), {
      target: { value: "parabola" },
    });
    expect(router.replace).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS));
    expect(router.replace).toHaveBeenLastCalledWith("/presentations?q=parabola", { scroll: false });
  });

  it("filtr bo'yicha bo'sh natija — tushuntirish va tozalash tugmasi", async () => {
    search.value = "sinf=6";
    api.list.mockResolvedValue({ count: 0, next: null, previous: null, results: [] });
    setup();
    expect(await screen.findByText(t.empty)).toBeTruthy();
  });

  it("umuman taqdimot yo'q — alohida matn", async () => {
    api.list.mockResolvedValue({ count: 0, next: null, previous: null, results: [] });
    setup();
    expect(await screen.findByText(t.none)).toBeTruthy();
  });

  it("«Yana ko'rsatish» keyingi sahifani yuklaydi", async () => {
    api.list
      .mockResolvedValueOnce({ count: 2, next: "x", previous: null, results: [card()] })
      .mockResolvedValueOnce({
        count: 2,
        next: null,
        previous: "x",
        results: [card({ id: "p2", title: "Parabola", chapter_id: "c2" })],
      });
    setup();
    fireEvent.click(await screen.findByRole("button", { name: t.more }));
    expect(await screen.findByText("Parabola")).toBeTruthy();
    expect(api.list).toHaveBeenLastCalledWith({}, 2);
    expect(screen.queryByRole("button", { name: t.more })).toBeNull();
  });
});
