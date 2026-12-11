// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import { MotionProvider } from "@/components/ui/motion";
import uz from "@/lib/i18n/messages/uz.json";
import type * as GamesApiModule from "@/lib/games/api";
import type { GameTopic } from "@/lib/games/api";
import { useGameStore } from "@/stores/game.store";

const api = vi.hoisted(() => ({
  questions: vi.fn(),
  startSession: vi.fn(),
}));
const auth = vi.hoisted(() => ({ status: "unauthenticated" as string }));
const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));

vi.mock("@/lib/games/api", async (importOriginal) => ({
  ...(await importOriginal<typeof GamesApiModule>()),
  getGamesApi: () => api,
}));
vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ status: auth.status, signedIn: auth.status === "authenticated" }),
}));
vi.mock("@/lib/i18n/navigation", () => ({ useRouter: () => router }));

import { GameStartModal } from "./GameStartModal";

const t = uz.games.modal;
const topic = (questionCount = 30): GameTopic => ({
  id: "3f2a9c1d-0b4e-4c1a-9b7e-000000000001",
  slug: "kasrlar-3f2a9c1d0b4e",
  kind: "textbook",
  title: "Kasrlar",
  subject: { slug: "matematika", title: { uz: "Matematika" } },
  grade: 5,
  textbook: { id: "b1", slug: "5-matematika", title: { uz: "Matematika 5" } },
  question_count: questionCount,
  chapter_level: 1,
  parent_chapter: null,
});
const question = {
  id: "q1",
  text: { uz: "?" },
  image: null,
  difficulty: "easy",
  options: [],
  answer_token: "x",
};

function setup(value: GameTopic = topic()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <QueryClientProvider client={client}>
        <MotionProvider>
          <GameStartModal topic={value} onClose={vi.fn()} />
        </MotionProvider>
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

/** Savollar bir necha to'plamga bo'linsa, avval «Davom etish» — to'plam qadami. */
async function pressStart(form: HTMLElement) {
  const next = within(form).queryByTestId("game-next");
  if (next) {
    fireEvent.click(next);
    fireEvent.click(await screen.findByTestId("game-start"));
    return;
  }
  fireEvent.click(within(form).getByTestId("game-start"));
}

async function pickAndContinue(game: string) {
  fireEvent.click(await screen.findByTestId(`game-option-${game}`));
  fireEvent.click(screen.getByTestId("game-continue"));
  return screen.findByTestId("game-setup");
}

beforeEach(() => {
  vi.clearAllMocks();
  auth.status = "unauthenticated";
  localStorage.clear();
  sessionStorage.clear();
  useGameStore.getState().reset();
  api.questions.mockResolvedValue({ topic: topic(), questions: [question] });
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute("open");
  };
});
afterEach(cleanup);

describe("GameStartModal", () => {
  it("preselects a game and shows the step indicator", async () => {
    setup();
    expect(await screen.findByText(t.pickTitle)).toBeTruthy();
    expect(screen.getByTestId("game-modal-step").textContent).toBe("1-qadam / 2");
    expect(screen.getByTestId("game-option-sirli-quti").getAttribute("aria-pressed")).toBe("true");
    const form = await pickAndContinue("sirli-quti");
    expect(screen.getByTestId("game-modal-step").textContent).toBe("2-qadam / 3");
    expect(within(form).getByTestId("game-summary").textContent).toBe(
      "2 jamoa · 16 ta quti: 13 ta savol va 3 ta bonus/jarima",
    );
    expect(form.textContent).not.toMatch(/daqiqa|soniya/);
  });

  it("allows only 2 teams in tug of war", async () => {
    setup();
    const form = await pickAndContinue("arqon-tortish");
    expect((within(form).getByTestId("teams-1") as HTMLButtonElement).disabled).toBe(true);
    expect((within(form).getByTestId("teams-3") as HTMLButtonElement).disabled).toBe(true);
    expect(within(form).getByTestId("teams-2").getAttribute("aria-pressed")).toBe("true");
    expect(within(form).getByText(t.ropeOnlyTwo)).toBeTruthy();
  });

  it("disables question counts above the topic's questions", async () => {
    setup(topic(13));
    const form = await pickAndContinue("omad-charhi");
    expect((within(form).getByTestId("questions-16") as HTMLButtonElement).disabled).toBe(true);
    expect((within(form).getByTestId("questions-24") as HTMLButtonElement).disabled).toBe(true);
    expect(within(form).getByTestId("questions-12").getAttribute("aria-pressed")).toBe("true");
  });

  it("mavzu savollari 24 dan oshsa — to'plamlar tanlanadi va qolgani 2-to'plamda", async () => {
    setup(topic(40));
    const form = await pickAndContinue("sirli-quti");
    fireEvent.click(within(form).getByTestId("questions-24"));
    // 24 quti = 21 savol + 3 bonus; 40 savol = 21 + 19.
    fireEvent.click(within(form).getByTestId("game-next"));
    const parts = await screen.findByTestId("game-parts");
    expect(within(parts).getByTestId("part-1")).toBeTruthy();
    expect(within(parts).getByTestId("part-2").textContent).toContain("22–40");
    expect(within(parts).queryByTestId("part-3")).toBeNull();
    fireEvent.click(within(parts).getByTestId("part-2"));
    fireEvent.click(within(parts).getByTestId("game-start"));
    await waitFor(() => expect(router.push).toHaveBeenCalled());
    expect(useGameStore.getState().part).toBe(2);
    expect(useGameStore.getState().partCount).toBe(2);
  });

  it("o'ynalgan to'plam belgilanadi va keyingisi tanlanadi; belgilar tozalanadi", async () => {
    localStorage.setItem(
      "maktab365-game-parts",
      JSON.stringify({
        state: { played: { "kasrlar-3f2a9c1d0b4e:sirli-quti:21": [1] } },
        version: 0,
      }),
    );
    setup(topic(40));
    const form = await pickAndContinue("sirli-quti");
    fireEvent.click(within(form).getByTestId("questions-24"));
    fireEvent.click(within(form).getByTestId("game-next"));
    const parts = await screen.findByTestId("game-parts");
    await waitFor(() => expect(within(parts).getByTestId("part-1").dataset.played).toBe("true"));
    expect(within(parts).getByTestId("part-2").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(within(parts).getByTestId("parts-clear"));
    await waitFor(() => expect(within(parts).queryByTestId("parts-clear")).toBeNull());
    expect(within(parts).getByTestId("part-1").dataset.played).toBeUndefined();
    localStorage.clear();
  });

  it("starts a guest game: stores setup and navigates", async () => {
    setup();
    const form = await pickAndContinue("sirli-quti");
    fireEvent.click(within(form).getByTestId("teams-3"));
    fireEvent.change(within(form).getByTestId("team-name-0"), {
      target: { value: "  Lochinlar " },
    });
    fireEvent.click(within(form).getByTestId("questions-8"));
    await pressStart(form);

    await waitFor(() =>
      expect(router.push).toHaveBeenCalledWith("/games/kasrlar-3f2a9c1d0b4e/sirli-quti"),
    );
    // Sirli quti: 8 quti = 7 savol + 1 maxsus; mavzuda 30 ta savol — to'plamlarga bo'linadi,
    // shuning uchun butun to'plam olinadi.
    expect(api.questions).toHaveBeenCalledWith("kasrlar-3f2a9c1d0b4e", 30);
    expect(api.startSession).not.toHaveBeenCalled();
    const state = useGameStore.getState();
    expect(state.game).toBe("sirli-quti");
    expect(state.scores.map((team) => team.name)).toEqual([
      "Lochinlar",
      "Qizil jamoa",
      "Yashil jamoa",
    ]);
    expect(state.session).toBeNull();
  });

  it("switches the page to fullscreen when the game starts", async () => {
    const request = vi.fn(() => Promise.resolve());
    Object.defineProperty(document.documentElement, "requestFullscreen", {
      configurable: true,
      value: request,
    });
    try {
      setup();
      const form = await pickAndContinue("omad-charhi");
      expect(request).not.toHaveBeenCalled();
      await pressStart(form);
      await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    } finally {
      delete (document.documentElement as Partial<HTMLElement>).requestFullscreen;
    }
  });

  it("never blocks a guest: any number of games starts", async () => {
    for (let game = 0; game < 25; game++) {
      setup();
      const form = await pickAndContinue("sirli-quti");
      await pressStart(form);
      await waitFor(() => expect(router.push).toHaveBeenCalledTimes(game + 1));
      cleanup();
    }
    expect(localStorage.length).toBe(0);
  });

  it("opens a stats session when signed in and starts even if it fails", async () => {
    auth.status = "authenticated";
    api.startSession.mockRejectedValue(new Error("network"));
    setup();
    const form = await pickAndContinue("omad-charhi");
    await pressStart(form);
    await waitFor(() => expect(router.push).toHaveBeenCalled());
    expect(api.startSession).toHaveBeenCalledWith("omad-charhi", "kasrlar-3f2a9c1d0b4e");
    expect(useGameStore.getState().session).toBeNull();
  });

  it("shows the team names note on step 2", async () => {
    setup();
    const form = await pickAndContinue("sirli-quti");
    expect(within(form).getByTestId("game-setup-note").textContent).toBe(
      "Jamoa nomlarini o'yin davomida ham o'zgartirish mumkin",
    );
  });
});
