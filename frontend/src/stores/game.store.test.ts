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

const question = (id: string, difficulty: "easy" | "medium" | "hard" = "easy") => ({
  id,
  text: { uz: id },
  image: null,
  difficulty,
  options: [],
  answer_token: id,
});

const setup = (game: "sirli-quti" | "omad-charhi", count: number, questions: number) => ({
  game,
  topic: { slug: "t", title: "T", grade: 9 } as never,
  teamNames: ["A", "B"],
  questionCount: count,
  questions: Array.from({ length: questions }, (_, i) => question(`q${i}`)),
  sessionId: null,
});

describe("Sirli quti", () => {
  it("qutilar jami = tanlangan son (maxsuslari bilan), savollar qolgan qutilarga qisqaradi", () => {
    useGameStore.getState().start(setup("sirli-quti", 24, 24));
    const { boxes, questions } = useGameStore.getState();
    expect(boxes).toHaveLength(24);
    expect(boxes.filter((box) => box.question === null)).toHaveLength(6);
    expect(questions).toHaveLength(18);
    expect(boxes.filter((box) => box.question !== null).map((box) => box.question)).toEqual(
      Array.from({ length: 18 }, (_, i) => i),
    );
  });

  it("bitta o'yinda 24 tadan ortiq savol yo'q", () => {
    useGameStore.getState().start(setup("omad-charhi", 24, 30));
    expect(useGameStore.getState().questions).toHaveLength(24);
    useGameStore.getState().start(setup("sirli-quti", 24, 30));
    expect(useGameStore.getState().boxes).toHaveLength(24);
  });

  it("maxsus quti kartasi navbatdagi jamoaga qo'llanadi va quti yopiladi", () => {
    useGameStore.getState().start(setup("sirli-quti", 8, 8));
    const store = () => useGameStore.getState();
    const cell = store().boxes.findIndex((box) => box.question === null);
    store().revealPower(cell, "treasure");
    store().applyBoxPower(cell);
    expect(store().scores[0]).toMatchObject({ score: 50, correct: 0, total: 0 });
    expect(store().boxes[cell].result).toBe("power");
    // Qayta qo'llanmaydi.
    store().applyBoxPower(cell);
    expect(store().scores[0].score).toBe(50);
  });

  it("to'g'ri javob berilgan ball bilan hisoblanadi", () => {
    useGameStore.getState().start(setup("sirli-quti", 8, 8));
    useGameStore.getState().answer(true, 20);
    expect(useGameStore.getState().scores[0]).toMatchObject({ score: 20, correct: 1, total: 1 });
  });
});

describe("Omad charhi", () => {
  it("o'ynalgan sektorlar yig'iladi, hammasi o'ynalganda o'yin tugaydi", () => {
    useGameStore.getState().start(setup("omad-charhi", 8, 3));
    const store = () => useGameStore.getState();
    store().next(2);
    expect(store().played).toEqual([2]);
    expect(store().index).toBe(1);
    expect(store().turn).toBe(1);
    store().next(2);
    expect(store().played).toEqual([2]);
    store().next(0);
    expect(store().finishedAt).toBeNull();
    store().next(1);
    expect(store().played).toEqual([2, 0, 1]);
    expect(store().finishedAt).not.toBeNull();
  });
});
