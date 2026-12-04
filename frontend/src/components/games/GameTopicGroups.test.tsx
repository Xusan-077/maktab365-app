// @vitest-environment jsdom
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import type * as GamesApiModule from "@/lib/games/api";
import type { GameTopic } from "@/lib/games/api";
import type { GameFilters } from "@/lib/games/filters";
import { groupTopicsBySubject } from "@/lib/games/groups";
import { GameTopicGroups } from "./GameTopicGroups";

const api = vi.hoisted(() => ({ topics: vi.fn() }));
vi.mock("@/lib/games/api", async (importOriginal) => ({
  ...(await importOriginal<typeof GamesApiModule>()),
  getGamesApi: () => api,
}));

vi.mock("@/lib/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const book = { id: "b1", slug: "5-matematika", title: { uz: "Matematika 5" } };
const subject = { slug: "matematika", title: { uz: "Matematika" } };
const topic = (id: string, over: Partial<GameTopic> = {}): GameTopic => ({
  id,
  slug: `${id}-000000000001`,
  kind: "textbook",
  title: `Mavzu ${id}`,
  subject,
  grade: 5,
  textbook: book,
  question_count: 12,
  chapter_level: 1,
  parent_chapter: null,
  ...over,
});

function show(
  topics: GameTopic[],
  { filters, totals }: { filters?: GameFilters; totals?: Map<string, number> } = {},
) {
  const onOpen = vi.fn();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="uz" messages={uz}>
        <GameTopicGroups
          groups={groupTopicsBySubject(topics)}
          filters={filters}
          totals={totals}
          onOpen={onOpen}
        />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
  return { onOpen, container: view.container };
}

afterEach(() => {
  cleanup();
  api.topics.mockReset();
});

const page = (results: GameTopic[], count: number, next: boolean) => ({
  count,
  next: next ? "next" : null,
  previous: null,
  results,
});

describe("GameTopicGroups", () => {
  it("har fan — bitta karta, ichida darsliklar (sinf, nom, havola); fansiz erkin mavzular — alohida", () => {
    const other = { id: "b2", slug: "6-matematika", title: { uz: "Matematika 6" } };
    show([
      topic("a"),
      topic("b", { textbook: other, grade: 6 }),
      topic("c", { kind: "free", textbook: null, subject: null, title: "Poytaxtlar" }),
    ]);
    const groups = screen.getAllByTestId("game-topic-group");
    expect(groups).toHaveLength(2);
    expect(within(groups[0]).getByRole("heading", { name: "Matematika" })).toBeTruthy();
    const books = within(groups[0]).getAllByTestId("game-topic-book");
    expect(books).toHaveLength(2);
    expect(books[0].textContent).toContain("5-sinf");
    expect(books[0].textContent).toContain("Matematika 5");
    expect(
      within(books[1])
        .getByRole("link", { name: /Darslik/ })
        .getAttribute("href"),
    ).toBe("/darsliklar/6/6-matematika");
    expect(
      within(groups[1]).getByRole("heading", { name: uz.games.groups.freeTitle }),
    ).toBeTruthy();
  });

  it("qator — mavzu sahifasiga havola; oddiy bosish modal ochadi, Ctrl bilan — yo'q", () => {
    const { onOpen } = show([topic("a")]);
    const row = screen.getByRole("link", { name: /Mavzu a/ });
    expect(row.getAttribute("href")).toBe("/uz/games/a-000000000001");
    fireEvent.click(row);
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ id: "a" }));
    fireEvent.click(row, { ctrlKey: true });
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("«Yana N ta mavzu» fan mavzularini 10 tadan ochadi va yig'adi", async () => {
    const all = Array.from({ length: 23 }, (_, i) => topic(`t${i}`));
    api.topics.mockImplementation((_filters: GameFilters, n: number) =>
      Promise.resolve(page(all.slice((n - 1) * 10, n * 10), all.length, n * 10 < all.length)),
    );
    show(all.slice(0, 4), { filters: { grade: 5 }, totals: new Map([["matematika", 23]]) });
    expect(screen.getAllByTestId("game-topic-open")).toHaveLength(4);
    expect(screen.getByText("23 ta mavzu")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Yana 10 ta mavzu/ }));
    await waitFor(() => expect(screen.getAllByTestId("game-topic-open")).toHaveLength(10));
    expect(api.topics).toHaveBeenLastCalledWith({ grade: 5, subject: "matematika" }, 1, 10);

    fireEvent.click(screen.getByRole("button", { name: /Yana 10 ta mavzu/ }));
    await waitFor(() => expect(screen.getAllByTestId("game-topic-open")).toHaveLength(20));
    fireEvent.click(screen.getByRole("button", { name: /Yana 3 ta mavzu/ }));
    await waitFor(() => expect(screen.getAllByTestId("game-topic-open")).toHaveLength(23));

    fireEvent.click(screen.getByRole("button", { name: uz.games.groups.showLess }));
    expect(screen.getAllByTestId("game-topic-open")).toHaveLength(4);
  });

  it("hamma mavzu ko'rinib tursa — tugma yo'q; qidirilgan so'z belgilanadi", () => {
    const { container } = show([topic("a"), topic("b")], {
      filters: { q: "Mavzu" },
      totals: new Map([["matematika", 2]]),
    });
    expect(screen.queryByRole("button")).toBeNull();
    expect(container.querySelector("mark")?.textContent).toBe("Mavzu");
  });

  it("bob va uning mavzulari ajralib turadi: bob qatori — nishon bilan, o'ynalmaydigan bob — sarlavha", () => {
    show([
      topic("bob", { chapter_level: 0, title: "I bob. Kasrlar" }),
      topic("s1", { parent_chapter: { id: "bob", title: "I bob. Kasrlar" }, title: "1-§. Ulush" }),
      topic("s2", { parent_chapter: { id: "bob2", title: "II bob. Foizlar" }, title: "5-§. Foiz" }),
    ]);
    const sections = screen.getAllByTestId("game-topic-section");
    expect(sections).toHaveLength(2);
    const chapterRow = within(sections[0]).getAllByTestId("game-topic-open")[0];
    expect(chapterRow.getAttribute("data-chapter")).toBe("true");
    expect(within(chapterRow).getByText(uz.games.groups.chapter)).toBeTruthy();
    expect(within(sections[0]).getByRole("link", { name: /1-§\. Ulush/ })).toBeTruthy();
    // Ikkinchi bob o'ynalmaydi — sarlavha havola emas, mavzusi esa havola.
    expect(within(sections[1]).getByText("II bob. Foizlar").closest("a")).toBeNull();
    expect(within(sections[1]).getAllByTestId("game-topic-open")).toHaveLength(1);
  });

  it("savollar soni — ikonka va raqam, to'liq matn title'da", () => {
    show([topic("a")]);
    const count = screen.getByTitle("12 ta savol");
    expect(count.textContent).toBe("12");
    expect(count.querySelector("svg")).toBeTruthy();
  });
});
