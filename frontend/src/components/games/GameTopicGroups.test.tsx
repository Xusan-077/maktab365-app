// @vitest-environment jsdom
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import type { GameTopic } from "@/lib/games/api";
import { groupTopicsByTextbook } from "@/lib/games/groups";
import { COLLAPSED_TOPICS, GameTopicGroups } from "./GameTopicGroups";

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

function show(topics: GameTopic[], query?: string) {
  const onOpen = vi.fn();
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <GameTopicGroups groups={groupTopicsByTextbook(topics)} query={query} onOpen={onOpen} />
    </NextIntlClientProvider>,
  );
  return { onOpen };
}

afterEach(cleanup);

describe("GameTopicGroups", () => {
  it("bir darslik mavzulari bitta ro'yxatda, erkin mavzular — alohida", () => {
    show([
      topic("a"),
      topic("b"),
      topic("c", { kind: "free", textbook: null, title: "Poytaxtlar" }),
    ]);
    const groups = screen.getAllByTestId("game-topic-group");
    expect(groups).toHaveLength(2);
    expect(within(groups[0]).getByRole("heading", { name: "Matematika 5" })).toBeTruthy();
    expect(within(groups[0]).getAllByTestId("game-topic-open")).toHaveLength(2);
    expect(within(groups[0]).getByText("5-sinf")).toBeTruthy();
    expect(
      within(groups[0])
        .getByRole("link", { name: /Darslik/ })
        .getAttribute("href"),
    ).toBe("/darsliklar/5/5-matematika");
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

  it("uzun ro'yxat yig'iq: «Yana N ta mavzu» ochadi va qayta yig'adi", () => {
    const many = Array.from({ length: COLLAPSED_TOPICS + 3 }, (_, i) => topic(`t${i}`));
    show(many);
    expect(screen.getAllByTestId("game-topic-open")).toHaveLength(COLLAPSED_TOPICS);
    fireEvent.click(screen.getByRole("button", { name: /Yana 3 ta mavzu/ }));
    expect(screen.getAllByTestId("game-topic-open")).toHaveLength(COLLAPSED_TOPICS + 3);
    fireEvent.click(screen.getByRole("button", { name: uz.games.groups.showLess }));
    expect(screen.getAllByTestId("game-topic-open")).toHaveLength(COLLAPSED_TOPICS);
  });

  it("qidiruvda hamma mavzu ko'rinadi va so'z belgilanadi", () => {
    const many = Array.from({ length: COLLAPSED_TOPICS + 2 }, (_, i) => topic(`t${i}`));
    const { container } = render(
      <NextIntlClientProvider locale="uz" messages={uz}>
        <GameTopicGroups groups={groupTopicsByTextbook(many)} query="Mavzu" onOpen={vi.fn()} />
      </NextIntlClientProvider>,
    );
    expect(screen.getAllByTestId("game-topic-open")).toHaveLength(COLLAPSED_TOPICS + 2);
    expect(container.querySelector("mark")?.textContent).toBe("Mavzu");
  });

  it("wide — bitta ustun; lastPartial — oxirgi guruh soni «N+»", () => {
    const other = { id: "b2", slug: "5-tabiat", title: { uz: "Tabiat 5" } };
    render(
      <NextIntlClientProvider locale="uz" messages={uz}>
        <GameTopicGroups
          groups={groupTopicsByTextbook([topic("a"), topic("b", { textbook: other })])}
          onOpen={vi.fn()}
          wide
          lastPartial
        />
      </NextIntlClientProvider>,
    );
    expect(screen.getByTestId("game-topics").getAttribute("data-wide")).toBe("true");
    const groups = screen.getAllByTestId("game-topic-group");
    expect(within(groups[0]).getByText("1 ta mavzu")).toBeTruthy();
    expect(within(groups[1]).getByText("1+ ta mavzu")).toBeTruthy();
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
