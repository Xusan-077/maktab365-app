// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import type { GameTopic } from "@/lib/games/api";
import { GameTopicCard } from "./GameTopicCard";

const base: GameTopic = {
  id: "t1",
  slug: "kasrlar-000000000001",
  kind: "textbook",
  title: "Kasrlar",
  subject: { slug: "matematika", title: { uz: "Matematika" } },
  grade: 5,
  textbook: { id: "b1", slug: "5-matematika", title: { uz: "Matematika 5" } },
  question_count: 12,
};

function show(topic: GameTopic, onOpen = vi.fn()) {
  const view = render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <GameTopicCard topic={topic} onOpen={onOpen} />
    </NextIntlClientProvider>,
  );
  return { ...view, onOpen };
}

afterEach(cleanup);

describe("GameTopicCard", () => {
  it("fan, sinf, mavzu va darslik ko'rinadi; fan rangi belgilangan", () => {
    const { container } = show(base);
    expect(screen.getByText("Matematika")).toBeTruthy();
    expect(screen.getByText("5-sinf")).toBeTruthy();
    expect(screen.getByText("Kasrlar")).toBeTruthy();
    expect(screen.getByText("Matematika 5")).toBeTruthy();
    expect(container.querySelector("article")?.getAttribute("data-subject-tone")).toBe("0");
  });

  it("o'yin tugmalari yo'q: butun karta bitta tugma, bosilsa modal", () => {
    const { onOpen } = show(base);
    expect(screen.queryByText(uz.games.list.box.name)).toBeNull();
    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: /Kasrlar/ }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("erkin mavzu (darsliksiz, fansiz) — fan o'rnida «Erkin mavzu»", () => {
    show({ ...base, kind: "free", title: "Poytaxtlar", subject: null, textbook: null });
    expect(screen.getByText("Poytaxtlar")).toBeTruthy();
    expect(screen.getByText(uz.games.card.freeTopic)).toBeTruthy();
  });

  it("erkin mavzu fani bo'lsa — fan nomi va «Erkin mavzu»", () => {
    show({
      ...base,
      kind: "free",
      textbook: null,
      subject: { slug: "geo", title: { uz: "Geografiya" } },
    });
    expect(screen.getByText("Geografiya")).toBeTruthy();
    expect(screen.getByText(uz.games.card.freeTopic)).toBeTruthy();
  });
});
