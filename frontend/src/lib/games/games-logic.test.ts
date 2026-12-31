import { describe, expect, it } from "vitest";
import {
  availableCounts,
  defaultTeamCount,
  fitQuestionCount,
  isGameId,
  questionsNeeded,
} from "./config";
import { allOpened, boxQuestionCount, isBoxBoard, makeBoxes, openBox, openedCount } from "./box";
import { gamesHref, parseGameFilters } from "./filters";
import {
  pullRope,
  ropeDots,
  ropeFinalWinner,
  ropePercent,
  ropeQuestionIndex,
  ropeWinner,
  ROPE_LIMIT,
} from "./rope";
import {
  applyAnswer,
  difficultyPoints,
  nextTurn,
  rankTeams,
  winners,
  type TeamResult,
} from "./scoring";
import {
  pickSector,
  remainingQuestions,
  sectorAt,
  sectorColors,
  spinRotation,
  wheelGradient,
} from "./wheel";

const team = (name: string, score = 0, correct = 0, total = 0): TeamResult => ({
  name,
  score,
  correct,
  total,
});

describe("scoring", () => {
  it("adds the given points per correct answer and counts every answer", () => {
    const teams = [team("A"), team("B")];
    const next = applyAnswer(teams, 1, true);
    expect(next[0]).toEqual(team("A"));
    expect(next[1]).toEqual(team("B", 1, 1, 1));
    expect(applyAnswer(next, 1, false)[1]).toEqual(team("B", 1, 1, 2));
    expect(applyAnswer(next, 1, true, 2)[1]).toEqual(team("B", 3, 2, 2));
    expect(teams[1]).toEqual(team("B"));
  });

  it("scores 10 / 15 / 20 by question difficulty", () => {
    expect(["easy", "medium", "hard"].map(difficultyPoints)).toEqual([10, 15, 20]);
    expect(difficultyPoints(undefined)).toBe(10);
    expect(difficultyPoints("unknown")).toBe(10);
  });

  it("rotates turns", () => {
    expect([0, 1, 2].map((turn) => nextTurn(turn, 3))).toEqual([1, 2, 0]);
    expect(nextTurn(0, 1)).toBe(0);
  });

  it("ranks by score, then correct answers; ties share a place", () => {
    const ranked = rankTeams([team("A", 20, 2), team("B", 30, 3), team("C", 20, 2)]);
    expect(ranked.map((t) => [t.name, t.place])).toEqual([
      ["B", 1],
      ["A", 2],
      ["C", 2],
    ]);
    expect(winners([team("A", 20, 2), team("B", 20, 2)])).toEqual([0, 1]);
    expect(winners([team("A"), team("B")])).toEqual([]);
  });
});

describe("wheel", () => {
  it("reads the sector under the top pointer", () => {
    expect(sectorAt(0, 8)).toBe(0);
    // Charx 45° burilsa tepada oxirgi sektor (soat yo'nalishiga teskari tomondagi).
    expect(sectorAt(45, 8)).toBe(7);
    expect(sectorAt(-45, 8)).toBe(1);
    expect(sectorAt(360 + 10, 6)).toBe(5);
    expect(sectorAt(720, 6)).toBe(0);
  });

  it("spins forward at least the given turns and lands on the target", () => {
    for (const sectors of [3, 6, 8]) {
      for (let target = 0; target < sectors; target++) {
        for (const jitter of [-0.5, 0, 0.3]) {
          const from = 1234.5;
          const to = spinRotation(from, target, sectors, 5, jitter);
          expect(to - from).toBeGreaterThanOrEqual(5 * 360);
          expect(to - from).toBeLessThan(6 * 360);
          expect(sectorAt(to, sectors)).toBe(target);
        }
      }
    }
  });
});

describe("wheel sectors", () => {
  it("keeps only unplayed questions on the wheel, in order", () => {
    expect(remainingQuestions(5, [1, 3])).toEqual([0, 2, 4]);
    expect(remainingQuestions(3, [0, 1, 2])).toEqual([]);
  });

  it("has one sector per question and never repeats a colour next to itself", () => {
    for (const count of [8, 9, 12, 13, 16, 17, 24]) {
      const colors = sectorColors(count);
      expect(colors).toHaveLength(count);
      colors.forEach((color, i) => expect(color).not.toBe(colors[(i + 1) % count]));
    }
    expect(wheelGradient(8, [2])).toContain("var(--sector-played, #cbd5e1) 90deg 135deg");
    expect(wheelGradient(8)).toContain("var(--sector-1, #4f5be0) 0deg 45deg");
    expect(wheelGradient(16).match(/deg,|deg\)/g)).toHaveLength(16);
  });

  it("only lands on questions that have not been played yet", () => {
    expect(pickSector(4, [0, 1, 3], () => 0.9)).toBe(2);
    expect(pickSector(4, [0, 1, 2, 3])).toBeNull();
    const seen = new Set<number>();
    const played: number[] = [];
    for (let i = 0; i < 16; i++) {
      const sector = pickSector(16, played, () => 0.5);
      expect(sector).not.toBeNull();
      expect(seen.has(sector!)).toBe(false);
      seen.add(sector!);
      played.push(sector!);
      const rotation = spinRotation(i * 1000, sector!, 16, 5, 0.3);
      expect(sectorAt(rotation, 16)).toBe(sector);
    }
    expect(seen.size).toBe(16);
  });
});

describe("box", () => {
  it("the chosen count is the total number of boxes; ~1 in 4 is special, the rest are questions", () => {
    for (const [count, questions] of [
      [8, 7],
      [12, 10],
      [16, 13],
      [24, 21],
      [13, 11],
    ] as const) {
      const boxes = makeBoxes(count);
      expect(boxes).toHaveLength(count);
      expect(boxQuestionCount(count)).toBe(questions);
      expect(boxes.flatMap((box) => (box.question === null ? [] : [box.question]))).toEqual(
        Array.from({ length: questions }, (_, index) => index),
      );
    }
  });

  it("opens each box once, counts opened boxes and finishes when all are open", () => {
    let boxes = makeBoxes(8);
    expect(allOpened(boxes)).toBe(false);
    boxes = openBox(boxes, 0, "correct");
    expect(openBox(boxes, 0, "wrong")[0].result).toBe("correct");
    expect(openedCount(boxes)).toBe(1);
    for (let index = 1; index < boxes.length; index++) boxes = openBox(boxes, index, "wrong");
    expect(openedCount(boxes)).toBe(boxes.length);
    expect(allOpened(boxes)).toBe(true);
  });

  it("rejects a saved board of an unknown shape", () => {
    expect(isBoxBoard(makeBoxes(4))).toBe(true);
    expect(isBoxBoard([{ kind: "bonus", question: null, result: null }])).toBe(false);
    expect(isBoxBoard([{ kind: "question", question: 0, result: null }])).toBe(true);
    expect(isBoxBoard("x")).toBe(false);
  });
});

describe("rope", () => {
  it("moves toward the team that answered correctly, clamped to the limit", () => {
    expect(pullRope(0, 0, true)).toBe(-1);
    expect(pullRope(0, 1, true)).toBe(1);
    expect(pullRope(2, 0, false)).toBe(2);
    expect(pullRope(ROPE_LIMIT, 1, true)).toBe(ROPE_LIMIT);
  });

  it("declares a winner when a team reaches its side", () => {
    expect(ropeWinner(-ROPE_LIMIT)).toBe(0);
    expect(ropeWinner(ROPE_LIMIT)).toBe(1);
    expect(ropeWinner(ROPE_LIMIT - 1)).toBeNull();
    let position = 0;
    for (let i = 0; i < ROPE_LIMIT; i++) position = pullRope(position, 1, true);
    expect(ropeWinner(position)).toBe(1);
  });

  it("decides the final winner by side; centre is a draw", () => {
    expect(ropeFinalWinner(-1)).toBe(0);
    expect(ropeFinalWinner(2)).toBe(1);
    expect(ropeFinalWinner(0)).toBeNull();
    expect(ropePercent(0)).toBe(50);
    expect(ropePercent(-ROPE_LIMIT)).toBe(0);
    expect(ropePercent(99)).toBe(100);
  });

  it("shows 11 position dots", () => {
    expect(ropeDots()).toEqual([-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5]);
  });

  it("splits questions between the teams and cycles each team's own", () => {
    expect([0, 1, 2, 3].map((cursor) => ropeQuestionIndex(0, cursor, 8))).toEqual([0, 2, 4, 6]);
    expect([0, 1, 2, 3, 4].map((cursor) => ropeQuestionIndex(1, cursor, 8))).toEqual([
      1, 3, 5, 7, 1,
    ]);
    expect(ropeQuestionIndex(0, 4, 9)).toBe(8);
    expect(ropeQuestionIndex(1, 4, 9)).toBe(1);
  });
});

describe("config", () => {
  it("limits counts by topic size", () => {
    expect(availableCounts(13)).toEqual([8, 12]);
    expect(fitQuestionCount(16, 13)).toBe(12);
    expect(fitQuestionCount(16, 40)).toBe(16);
    // Sirli quti: son — qutilar jami, 24 quti uchun 21 savol yetadi.
    expect(questionsNeeded(24, "sirli-quti")).toBe(21);
    expect(questionsNeeded(24, "omad-charhi")).toBe(24);
    expect(availableCounts(21, "sirli-quti")).toEqual([8, 12, 16, 24]);
    expect(availableCounts(18, "sirli-quti")).toEqual([8, 12, 16]);
    expect(availableCounts(18, "arqon-tortish")).toEqual([8, 12, 16]);
    expect(defaultTeamCount("arqon-tortish")).toBe(2);
    expect(isGameId("omad-charhi")).toBe(true);
    expect(isGameId("natija")).toBe(false);
  });
});

describe("filters", () => {
  it("parses and serializes the URL query", () => {
    expect(parseGameFilters(new URLSearchParams("q=+kasr+&grade=5&subject=matematika"))).toEqual({
      q: "kasr",
      grade: 5,
      subject: "matematika",
    });
    expect(parseGameFilters({ grade: "12", subject: "<x>" })).toEqual({
      q: undefined,
      grade: undefined,
      subject: undefined,
    });
    expect(gamesHref({ grade: 5, q: "kasr" })).toBe("/games?q=kasr&grade=5");
    expect(gamesHref({})).toBe("/games");
    expect(gamesHref({ game: "omad-charhi" })).toBe("/games?game=omad-charhi");
    expect(parseGameFilters({ game: "omad-charhi" }).game).toBe("omad-charhi");
    expect(parseGameFilters({ game: "<x>" }).game).toBeUndefined();
  });
});

describe("wheel interaction", () => {
  it("reads the rotation from a computed transform matrix", async () => {
    const { rotationFromTransform } = await import("./wheel");
    const rad = (deg: number) => (deg * Math.PI) / 180;
    const m = (deg: number) => `matrix(${Math.cos(rad(deg))}, ${Math.sin(rad(deg))}, 0, 0, 0, 0)`;
    expect(rotationFromTransform(m(90))).toBeCloseTo(90);
    expect(rotationFromTransform(m(-30))).toBeCloseTo(330);
    expect(rotationFromTransform("none")).toBeNull();
  });

  it("measures pointer angles clockwise from the top and the shortest delta", async () => {
    const { angleDelta, pointerAngle } = await import("./wheel");
    expect(pointerAngle(0, -10)).toBe(0);
    expect(pointerAngle(10, 0)).toBe(90);
    expect(pointerAngle(0, 10)).toBe(180);
    expect(angleDelta(350, 10)).toBe(20);
    expect(angleDelta(10, 350)).toBe(-20);
  });

  it("maps flick speed to 3…8 turns", async () => {
    const { flickTurns } = await import("./wheel");
    expect(flickTurns(0.25)).toBe(3);
    expect(flickTurns(-0.8)).toBe(5);
    expect(flickTurns(5)).toBe(8);
  });
});

describe("wheel reverse spin", () => {
  it("lands on the target when spun counter-clockwise", async () => {
    const { sectorAt, spinRotation } = await import("./wheel");
    for (const target of [0, 3, 7]) {
      const rotation = spinRotation(123, target, 8, 4, 0.2, -1);
      expect(rotation).toBeLessThan(123 - 4 * 360 + 1);
      expect(sectorAt(rotation, 8)).toBe(target);
    }
  });
});

describe("wheel pointer physics", () => {
  it("a pin pushes the pointer only inside the contact range and in the spin direction", async () => {
    const { pinPush, POINTER_MAX_DEG } = await import("./wheel");
    // 8 sektor: pinlar har 45°; pin 5° qolganda soat yo'nalishida — itariladi.
    expect(pinPush(-5, 8, 1)).toBeLessThan(0);
    expect(pinPush(-0.0001, 8, 1)).toBeCloseTo(-POINTER_MAX_DEG, 1);
    expect(pinPush(-20, 8, 1)).toBeNull();
    expect(pinPush(5, 8, 1)).toBeNull();
    expect(pinPush(5, 8, -1)).toBeGreaterThan(0);
    expect(pinPush(10, 1, 1)).toBeNull();
  });

  it("springs back to rest without endless jitter", async () => {
    const { stepPointer } = await import("./wheel");
    let state = { angle: -28, velocity: 0 };
    let maxOvershoot = 0;
    for (let i = 0; i < 120; i++) {
      state = stepPointer(state, null, 1 / 60);
      maxOvershoot = Math.max(maxOvershoot, state.angle);
    }
    expect(maxOvershoot).toBeGreaterThan(0);
    expect(maxOvershoot).toBeLessThan(28);
    expect(state).toEqual({ angle: 0, velocity: 0 });
  });

  it("follows the pin while pushed and is fully pushed when a pin skipped past", async () => {
    const { stepPointer, POINTER_MAX_DEG } = await import("./wheel");
    expect(stepPointer({ angle: -5, velocity: 0 }, -12, 1 / 60).angle).toBe(-12);
    // Pin bundan kamroq itarsa — strelka o'z harakatini davom ettiradi.
    expect(stepPointer({ angle: -20, velocity: 0 }, -12, 1 / 60).angle).not.toBe(-12);
    expect(stepPointer({ angle: 0, velocity: 0 }, null, 1 / 60, 1).angle).toBe(-POINTER_MAX_DEG);
  });
});
