// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type { GameQuestion } from "@/lib/games/api";

const api = vi.hoisted(() => ({ check: vi.fn() }));
vi.mock("@/lib/games/api", () => ({ getGamesApi: () => api }));

import { useQuestionRound } from "./useQuestionRound";

const QUESTION = {
  id: "q1",
  text: { uz: "2 + 2?" },
  answer_token: "tok",
  options: [
    { id: "a", text: { uz: "3" } },
    { id: "b", text: { uz: "4" } },
    { id: "c", text: { uz: "5" } },
    { id: "d", text: { uz: "6" } },
  ],
} as unknown as GameQuestion;

beforeEach(() => {
  vi.useFakeTimers();
  api.check.mockReset();
});
afterEach(() => vi.useRealTimers());

describe("useQuestionRound", () => {
  it("vaqt cheklanmagan: 10 daqiqadan keyin ham savol ochiq", () => {
    const onResolved = vi.fn();
    const { result } = renderHook(() => useQuestionRound({ question: QUESTION, onResolved }));
    act(() => {
      vi.advanceTimersByTime(10 * 60 * 1000);
    });
    expect(result.current.outcome).toBeNull();
    expect(result.current.locked).toBe(false);
    expect(onResolved).not.toHaveBeenCalled();
    expect("remaining" in result.current).toBe(false);
  });

  it("javob tanlansa natija va onResolved bir marta", async () => {
    api.check.mockResolvedValue({ correct: true, correct_option_id: "b" });
    const onResolved = vi.fn();
    const { result } = renderHook(() => useQuestionRound({ question: QUESTION, onResolved }));
    await act(async () => {
      await result.current.choose(1);
    });
    expect(api.check).toHaveBeenCalledWith("tok", "b");
    expect(result.current.outcome).toMatchObject({ kind: "answered", correct: true });
    expect(result.current.stateOf("b")).toBe("correct");
    expect(onResolved).toHaveBeenCalledTimes(1);
    expect(onResolved.mock.calls[0][0]).toBe(true);
  });
});
