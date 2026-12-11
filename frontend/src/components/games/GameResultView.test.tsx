// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { AnchorHTMLAttributes } from "react";
import uz from "@/lib/i18n/messages/uz.json";
import type { TeamResult } from "@/lib/games/scoring";
import { GameResultView } from "./GameResultView";

const store = vi.hoisted(() => ({ scores: [] as TeamResult[] }));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ status: "unauthenticated", signedIn: false }),
}));
vi.mock("@/hooks/useSound", () => ({
  useSound: () => ({ muted: false, toggle: vi.fn(), play: vi.fn() }),
}));
vi.mock("@/lib/i18n/navigation", () => ({
  Link: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props} />,
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}));
vi.mock("./GameStartModal", () => ({ GameStartModal: () => null }));
vi.mock("./Confetti", () => ({ Confetti: () => null }));
vi.mock("@/stores/game.store", () => ({
  useGameHydrated: () => true,
  useGameStore: () => ({
    game: "sirli-quti",
    topic: { slug: "mavzu", title: "Mavzu", grade: 5 },
    scores: store.scores,
    session: null,
    startedAt: 0,
    finishedAt: 120_000,
    fastest: null,
    questionCount: 12,
  }),
}));

beforeEach(() => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function show(scores: TeamResult[]) {
  store.scores = scores;
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <GameResultView topicSlug="mavzu" />
    </NextIntlClientProvider>,
  );
}

const team = (name: string, score: number, correct: number): TeamResult => ({
  name,
  score,
  correct,
  total: 4,
});

const places = (testId: string) =>
  screen
    .getAllByTestId(testId)
    .map((element) => [
      element.textContent?.includes("Ko'k")
        ? "Ko'k"
        : element.textContent?.includes("Qizil")
          ? "Qizil"
          : "Yashil",
      element.getAttribute("data-place"),
    ]);

describe("GameResultView", () => {
  it("teng ball olgan jamoalar bir xil o'rinda va bir xil balandlikda", () => {
    show([team("Ko'k", 20, 2), team("Qizil", 30, 3), team("Yashil", 20, 2)]);
    expect(places("ranking-team")).toEqual([
      ["Qizil", "1"],
      ["Ko'k", "2"],
      ["Yashil", "2"],
    ]);
    const bars = screen
      .getAllByTestId("podium-team")
      .map((column) => (column.lastElementChild as HTMLElement).style.height);
    // Ekranda 2-1-3 tartibida: Ko'k (2), Qizil (1), Yashil (2).
    expect(bars).toEqual(["220px", "300px", "220px"]);
    expect(screen.getByTestId("game-headline").textContent).toBe("Qizil g'olib!");
  });

  it("durangda g'oliblar nomi bilan, ikkalasiga ham 1-o'rin", () => {
    show([team("Ko'k", 30, 3), team("Qizil", 30, 3), team("Yashil", 10, 1)]);
    expect(screen.getByTestId("game-headline").textContent).toBe("Durang! Ko'k va Qizil teng");
    expect(places("podium-team").filter(([, place]) => place === "1")).toHaveLength(2);
  });

  it("jamoa bosilganda batafsil natijasi ko'rsatiladi", () => {
    show([team("Ko'k", 20, 2), team("Qizil", 35, 3)]);
    const detail = () => screen.getByTestId("result-team-detail");
    expect(within(detail()).getByText("Qizil")).toBeTruthy();
    expect(detail().textContent).toContain("Yetakchi");

    const blue = screen
      .getAllByTestId("podium-team")
      .find((el) => el.textContent?.includes("Ko'k"));
    fireEvent.click(blue!);
    expect(blue!.getAttribute("aria-pressed")).toBe("true");
    expect(detail().textContent).toContain("Yetakchidan 15 ball orqada");
    expect(detail().textContent).toContain("2/4");
  });

  it("hech kim ball olmasa kubok yo'q, ustunlar teng", () => {
    show([team("Ko'k", 0, 0), team("Qizil", 0, 0)]);
    expect(screen.getByTestId("game-headline").textContent).toBe(uz.games.result.noWinner);
    const bars = screen
      .getAllByTestId("podium-team")
      .map((column) => (column.lastElementChild as HTMLElement).style.height);
    expect(new Set(bars).size).toBe(1);
  });
});
