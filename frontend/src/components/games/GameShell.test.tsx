// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { AnchorHTMLAttributes } from "react";
import uz from "@/lib/i18n/messages/uz.json";
import { GAME_IDS } from "@/lib/games/config";
import { GameShell } from "./GameShell";

vi.mock("@/hooks/useSound", () => ({
  useSound: () => ({ muted: false, toggle: vi.fn(), play: vi.fn() }),
}));
vi.mock("@/lib/i18n/navigation", () => ({
  Link: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props} />,
}));

const exitFullscreen = vi.fn(() => Promise.resolve());

beforeEach(() => {
  Object.defineProperty(document.documentElement, "requestFullscreen", {
    configurable: true,
    value: vi.fn(() => Promise.resolve()),
  });
  Object.defineProperty(document, "exitFullscreen", { configurable: true, value: exitFullscreen });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  delete (document.documentElement as Partial<HTMLElement>).requestFullscreen;
  Object.defineProperty(document, "fullscreenElement", { configurable: true, value: null });
});

function show(game: (typeof GAME_IDS)[number]) {
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <GameShell game={game} header={<header>sarlavha</header>}>
        <main />
      </GameShell>
    </NextIntlClientProvider>,
  );
}

describe("GameShell", () => {
  it.each(GAME_IDS)("%s: bir xil boshqaruv — ovoz, to'liq ekran, chiqish", (game) => {
    show(game);
    const tools = screen.getByTestId("game-tools");
    const labels = [...tools.querySelectorAll("button, a")].map((element) =>
      element.getAttribute("data-testid"),
    );
    expect(labels).toEqual(["game-sound", "game-fullscreen", "game-exit"]);
  });

  it("to'liq ekranda ochilgan o'yin tugmasi holatni ko'rsatadi, chiqish uni yopadi", () => {
    Object.defineProperty(document, "fullscreenElement", {
      configurable: true,
      value: document.documentElement,
    });
    show("sirli-quti");
    const button = screen.getByTestId("game-fullscreen");
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(button.getAttribute("aria-label")).toBe(uz.games.play.exitFullscreen);
    fireEvent.click(screen.getByTestId("game-exit"));
    expect(exitFullscreen).toHaveBeenCalledTimes(1);
  });
});
