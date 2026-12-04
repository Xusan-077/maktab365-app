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
});
