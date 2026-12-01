// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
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

function show(topic: GameTopic) {
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <GameTopicCard topic={topic} onPlay={vi.fn()} />
    </NextIntlClientProvider>,
  );
}

afterEach(cleanup);

describe("GameTopicCard", () => {
  it("darslik mavzusida fan va darslik nomi", () => {
    show(base);
    expect(screen.getByText("Matematika")).toBeTruthy();
    expect(screen.getByText("Matematika 5")).toBeTruthy();
  });

  it("erkin mavzu (darsliksiz, fansiz) xatosiz chiziladi", () => {
    show({ ...base, kind: "free", title: "Poytaxtlar", subject: null, textbook: null });
    expect(screen.getByText("Poytaxtlar")).toBeTruthy();
    expect(screen.getByText(uz.games.card.freeTopic)).toBeTruthy();
  });

  it("erkin mavzu fani bo'lsa — fan chipi", () => {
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
