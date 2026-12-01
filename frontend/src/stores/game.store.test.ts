// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useGameStore } from "./game.store";

const T0 = new Date("2026-12-01T09:00:00Z").getTime();

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
  useGameStore.setState({
    rope: { position: 0, cursor: [0, 0], endsAt: T0 + 180_000, pausedAt: null },
    finishedAt: null,
  });
});
afterEach(() => {
  useGameStore.getState().reset();
  vi.useRealTimers();
});

describe("arqon pauzasi", () => {
  it("pauza davomiyligi umumiy taymerga qo'shiladi", () => {
    useGameStore.getState().pauseRope();
    expect(useGameStore.getState().rope?.pausedAt).toBe(T0);
    vi.advanceTimersByTime(5000);
    useGameStore.getState().resumeRope();
    const rope = useGameStore.getState().rope!;
    expect(rope.pausedAt).toBeNull();
    expect(rope.endsAt).toBe(T0 + 185_000);
  });

  it("ikki marta pauza — vaqt bir marta hisoblanadi; pauzasiz resume hech narsa qilmaydi", () => {
    useGameStore.getState().resumeRope();
    expect(useGameStore.getState().rope?.endsAt).toBe(T0 + 180_000);
    useGameStore.getState().pauseRope();
    vi.advanceTimersByTime(2000);
    useGameStore.getState().pauseRope();
    vi.advanceTimersByTime(1000);
    useGameStore.getState().resumeRope();
    expect(useGameStore.getState().rope?.endsAt).toBe(T0 + 183_000);
  });
});
