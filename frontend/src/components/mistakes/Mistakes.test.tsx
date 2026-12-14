// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";

const api = vi.hoisted(() => ({ summary: vi.fn(), practice: vi.fn(), answer: vi.fn() }));

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock("@/lib/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/lib/mistakes/api", () => ({
  mistakesApi: api,
  practicePath: (scope: { subject?: string; chapterId?: string } = {}) =>
    `/practice/${scope.subject ?? scope.chapterId ?? ""}`,
  mistakeQueries: {
    summary: () => ({ queryKey: ["summary"], queryFn: () => api.summary() }),
    practice: () => ({ queryKey: ["practice"], queryFn: () => api.practice() }),
  },
}));

import { MistakesPractice } from "./MistakesPractice";
import { MistakesView } from "./MistakesView";

const t = uz.mistakes;

const subject = (slug: string, title: string, count: number) => ({
  slug,
  title: { uz: title },
  count,
  topics: [{ chapter_id: `${slug}-1`, title: `${title} mavzusi`, grade: 9, count }],
});

const question = (id: string) => ({
  id,
  text: { uz: `Savol ${id}` },
  image: null,
  options: [
    { id: `${id}-a`, text: { uz: "Birinchi" } },
    { id: `${id}-b`, text: { uz: "Ikkinchi" } },
  ],
});

function setup(node: React.ReactNode) {
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <QueryClientProvider client={new QueryClient()}>{node}</QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe("Mening xatolarim", () => {
  it("fan chipi bosilsa faqat shu fan qoladi", async () => {
    api.summary.mockResolvedValue({
      total: 8,
      subjects: [subject("fizika", "Fizika", 2), subject("biologiya", "Biologiya", 6)],
    });
    setup(<MistakesView />);
    expect((await screen.findByTestId("mistakes-total")).textContent).toContain("8 ta savol");
    expect(screen.getByText("Biologiya mavzusi")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Fizika/ }));
    expect(screen.queryByText("Biologiya mavzusi")).toBeNull();
    expect(screen.getByText("Fizika mavzusi")).toBeTruthy();
  });

  it("mashq: 1-klavish javob beradi, oxirida natija chiqadi", async () => {
    api.practice.mockResolvedValue([question("q1")]);
    api.answer.mockResolvedValue({
      correct: true,
      correct_option_id: "q1-a",
      xp: 5,
      total_xp: 100,
      remaining: 0,
    });
    setup(<MistakesPractice />);
    await screen.findByText("Savol q1");
    const search = document.body.appendChild(document.createElement("input"));
    fireEvent.keyDown(search, { key: "1" });
    expect(api.answer).not.toHaveBeenCalled();
    search.remove();
    fireEvent.keyDown(window, { key: "1" });
    expect(await screen.findByText(t.removed)).toBeTruthy();
    expect(api.answer).toHaveBeenCalledWith("q1", "q1-a");
    fireEvent.click(screen.getByTestId("mistakes-next"));
    expect(screen.getByText(t.resultPerfect)).toBeTruthy();
    expect(screen.getByTestId("mistakes-score").textContent).toContain("1 tadan 1");
    expect(screen.queryByRole("button", { name: t.again })).toBeNull();
  });
});
