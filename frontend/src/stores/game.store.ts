import { useEffect, useState } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { GameQuestion, GameTopic } from "@/lib/games/api";
import {
  allOpened,
  isBoxBoard,
  boxQuestionCount,
  makeBoxes,
  openBox,
  setBoxPower,
  type BoxCell,
  type BoxResult,
} from "@/lib/games/box";
import { applyPower, type PowerChoice, type PowerId } from "@/lib/games/power-ups";
import { isGameId, MAX_GAME_QUESTIONS, type GameId } from "@/lib/games/config";
import { pullRope, ROPE_SECONDS, ropeWinner } from "@/lib/games/rope";
import { applyAnswer, nextTurn, POINTS_CORRECT, type TeamResult } from "@/lib/games/scoring";

export const GAME_STORAGE_KEY = "maktab365-game";

export interface GameSetup {
  game: GameId;
  topic: GameTopic;
  teamNames: string[];
  questionCount: number;
  questions: GameQuestion[];
  /** Kirgan foydalanuvchida server sessiyasi; mehmonda `null`. */
  sessionId: string | null;
  /** Mavzu savollari to'plamlari: nechanchi to'plam (1 dan) va jami; standart 1/1. */
  part?: number;
  partCount?: number;
  /** Keyingi to'plamda jamoalar balli saqlanadi (jamoa nomlari ham shundan). */
  scores?: TeamResult[];
}

/** Arqon tortish: `position` — arqon belgisi, `cursor` — har jamoa nechanchi savolda. */
export interface RopeState {
  position: number;
  cursor: [number, number];
  /** Umumiy taymer tugaydigan vaqt (ms) — sahifa yangilansa ham davom etadi. */
  endsAt: number;
  /** Savol rasmi kattalashtirilganda taymer to'xtaydi (ms); `null` — yuryapti. */
  pausedAt: number | null;
}

interface GameState {
  game: GameId | null;
  topic: GameTopic | null;
  questionCount: number;
  /** Savollar to'plami: joriy (1 dan) va jami. */
  part: number;
  partCount: number;
  questions: GameQuestion[];
  /** Jamoalar natijasi (nom, ball, to'g'ri javoblar, jami). */
  scores: TeamResult[];
  /** Navbatdagi jamoa indeksi. */
  turn: number;
  /** Omad charhi: o'ynalgan savollar soni. */
  index: number;
  /** Omad charhi: o'ynalgan sektorlar (= savol indekslari), o'ynalish tartibida. */
  played: number[];
  /** Sirli quti: qutilar to'ri. */
  boxes: BoxCell[];
  /** Omad charhi: charxning joriy burilishi (gradus). */
  rotation: number;
  rope: RopeState | null;
  /** Eng tez to'g'ri javob (natija sahifasi uchun). */
  fastest: { team: number; seconds: number } | null;
  session: string | null;
  startedAt: number | null;
  finishedAt: number | null;

  start: (setup: GameSetup) => void;
  /** Navbatdagi jamoa javobi: ball qo'shiladi (navbat `next` da almashadi). */
  answer: (correct: boolean, points?: number) => void;
  /** To'g'ri javob vaqti: eng tezi eslab qolinadi. */
  noteFastest: (team: number, ms: number) => void;
  /** Sirli quti: qutini natija bilan ochadi. */
  openBox: (cell: number, result: BoxResult) => void;
  /** Sirli quti: maxsus qutiga ochilgan paytda tanlangan karta (yangilansa o'zgarmaydi). */
  revealPower: (cell: number, power: PowerId) => void;
  /** Sirli quti: karta ta'sirini navbatdagi jamoaga qo'llaydi va qutini yopadi. */
  applyBoxPower: (cell: number, choice?: PowerChoice) => void;
  /** Omad charhi: yangi burilish burchagi. */
  spin: (rotation: number) => void;
  /**
   * Navbat keyingi jamoaga. Quti: hamma quti ochilsa o'yin tugaydi. Charx: `sector` — o'ynalgan
   * sektor (savol); hamma savol o'ynalsa o'yin tugaydi.
   */
  next: (sector?: number) => void;
  /** Arqon tortish: jamoa javobi — to'g'ri bo'lsa arqon tortiladi, jamoaga yangi savol. */
  ropeAnswer: (team: 0 | 1, correct: boolean) => void;
  /** Arqon taymerini to'xtatadi (rasm oynasi ochildi); takroriy chaqiruv e'tiborsiz. */
  pauseRope: () => void;
  /** Start sanog'i (3-2-1) tugaganda Arqon taymerini to'liq vaqtdan boshlaydi. */
  restartRopeClock: () => void;
  /** Pauza davomiyligini `endsAt` ga qo'shib taymerni davom ettiradi. */
  resumeRope: () => void;
  finish: () => void;
  reset: () => void;
}

/** Pauzadan chiqish: to'xtab turgan vaqt tugash vaqtiga qo'shiladi. */
const resumed = (rope: RopeState): RopeState =>
  rope.pausedAt == null
    ? { ...rope, pausedAt: null }
    : { ...rope, endsAt: rope.endsAt + (Date.now() - rope.pausedAt), pausedAt: null };

const EMPTY = {
  game: null,
  topic: null,
  questionCount: 0,
  part: 1,
  partCount: 1,
  questions: [],
  scores: [],
  turn: 0,
  index: 0,
  played: [],
  boxes: [],
  rotation: 0,
  rope: null,
  fastest: null,
  session: null,
  startedAt: null,
  finishedAt: null,
} satisfies Partial<GameState>;

/**
 * O'yin holati: modal sozlaydi, o'yin va natija sahifalari o'qiydi. Sahifa yangilansa
 * `sessionStorage` dan tiklanadi (tab yopilsa yo'qoladi — boshqa tabga aralashmaydi).
 */
export const useGameStore = create<GameState>()(
  persist(
    (set, get) => ({
      ...EMPTY,
      start: (setup) => {
        // Bitta o'yinda ko'pi bilan 24 ta. Sirli qutida tanlangan son — qutilar jami: maxsus
        // (bonus/jarima) qutilar shu songa kiradi, savollar esa qolgan qutilar soniga qisqaradi.
        const pool = setup.questions.slice(0, MAX_GAME_QUESTIONS);
        const box = setup.game === "sirli-quti";
        // Qutilar jami — tanlangan son; savollar kam kelsa, son ularga sig'guncha kamayadi.
        let boxTotal = Math.min(setup.questionCount, MAX_GAME_QUESTIONS);
        while (boxTotal > 0 && boxQuestionCount(boxTotal) > pool.length) boxTotal--;
        const questions = box ? pool.slice(0, boxQuestionCount(boxTotal)) : pool;
        set({
          game: setup.game,
          topic: setup.topic,
          questionCount: setup.questionCount,
          part: setup.part ?? 1,
          partCount: setup.partCount ?? 1,
          questions,
          scores:
            setup.scores ??
            setup.teamNames.map((name) => ({ name, score: 0, correct: 0, total: 0 })),
          turn: 0,
          index: 0,
          played: [],
          // Qutilar jami = tanlangan son; ~har 4 tadan biri maxsus, qolganlari — savollar tartibda.
          boxes: box ? makeBoxes(boxTotal) : [],
          rotation: 0,
          rope:
            setup.game === "arqon-tortish"
              ? {
                  position: 0,
                  cursor: [0, 0],
                  endsAt: Date.now() + ROPE_SECONDS * 1000,
                  pausedAt: null,
                }
              : null,
          fastest: null,
          session: setup.sessionId,
          startedAt: Date.now(),
          finishedAt: null,
        });
      },
      answer: (correct, points = POINTS_CORRECT) =>
        set((state) => ({ scores: applyAnswer(state.scores, state.turn, correct, points) })),
      noteFastest: (team, ms) => {
        const seconds = Math.max(1, Math.round(ms / 1000));
        const { fastest } = get();
        if (!fastest || seconds < fastest.seconds) set({ fastest: { team, seconds } });
      },
      openBox: (cell, result) => set((state) => ({ boxes: openBox(state.boxes, cell, result) })),
      revealPower: (cell, power) =>
        set((state) => ({ boxes: setBoxPower(state.boxes, cell, power) })),
      applyBoxPower: (cell, choice) => {
        const { boxes, scores, turn } = get();
        const box = boxes[cell];
        if (!box?.power || box.result !== null) return;
        set({
          scores: applyPower(scores, turn, box.power, choice),
          boxes: openBox(boxes, cell, "power"),
        });
      },
      spin: (rotation) => set({ rotation }),
      next: (sector) => {
        const { game, questions, turn, scores, boxes, played } = get();
        if (game === "sirli-quti" && allOpened(boxes)) return get().finish();
        if (game === "omad-charhi") {
          const nextPlayed =
            sector === undefined || played.includes(sector) ? played : [...played, sector];
          set({ played: nextPlayed, index: nextPlayed.length });
          if (nextPlayed.length >= questions.length) return get().finish();
        }
        set({ turn: nextTurn(turn, scores.length) });
      },
      ropeAnswer: (team, correct) => {
        const { rope, finishedAt } = get();
        if (!rope || finishedAt !== null) return;
        const position = pullRope(rope.position, team, correct);
        const cursor: [number, number] = [...rope.cursor];
        cursor[team] += 1;
        set((state) => ({
          scores: applyAnswer(state.scores, team, correct),
          rope: { ...rope, position, cursor },
        }));
        if (ropeWinner(position) !== null) get().finish();
      },
      pauseRope: () => {
        const { rope } = get();
        if (!rope || rope.pausedAt != null) return;
        set({ rope: { ...rope, pausedAt: Date.now() } });
      },
      restartRopeClock: () => {
        const { rope } = get();
        if (!rope) return;
        set({ rope: { ...rope, endsAt: Date.now() + ROPE_SECONDS * 1000, pausedAt: null } });
      },
      resumeRope: () => {
        const { rope } = get();
        if (!rope || rope.pausedAt == null) return;
        set({ rope: resumed(rope) });
      },
      finish: () => set((state) => ({ finishedAt: state.finishedAt ?? Date.now() })),
      reset: () => set({ ...EMPTY }),
    }),
    {
      name: GAME_STORAGE_KEY,
      storage: createJSONStorage(() => sessionStorage),
      partialize: ({
        game,
        topic,
        questionCount,
        part,
        partCount,
        questions,
        scores,
        turn,
        index,
        played,
        boxes,
        rotation,
        rope,
        fastest,
        session,
        startedAt,
        finishedAt,
      }) => ({
        game,
        topic,
        questionCount,
        part,
        partCount,
        questions,
        scores,
        turn,
        index,
        played,
        boxes,
        rotation,
        rope,
        fastest,
        session,
        startedAt,
        finishedAt,
      }),
      merge: (persisted, current) => {
        const saved = persisted as Partial<GameState> | undefined;
        if (!saved || !isGameId(saved.game) || !saved.topic || !Array.isArray(saved.questions)) {
          return current;
        }
        // Eski shakldagi quti to'ri tiklanmaydi.
        if (saved.boxes !== undefined && !isBoxBoard(saved.boxes)) return current;
        if (saved.played !== undefined && !Array.isArray(saved.played)) return current;
        // Rasm oynasi ochiq paytda sahifa yangilangan bo'lsa — oyna yo'q, taymer davom etsin.
        const rope = saved.rope ? resumed(saved.rope) : saved.rope;
        return { ...current, ...saved, ...(rope !== undefined && { rope }) };
      },
      // SSR'da sessionStorage yo'q: sahifa mount bo'lgach `useGameHydrated` tiklaydi.
      skipHydration: true,
    },
  ),
);

/** O'yin/natija sahifalari: `sessionStorage` dan tiklanguncha `false` (SSR va birinchi render). */
export function useGameHydrated(): boolean {
  // Serverda `sessionStorage` yo'q — persist middleware `persist` API'sini qo'shmaydi.
  const [hydrated, setHydrated] = useState(() => useGameStore.persist?.hasHydrated() ?? false);
  useEffect(() => {
    if (useGameStore.persist.hasHydrated()) return;
    const unsubscribe = useGameStore.persist.onFinishHydration(() => setHydrated(true));
    void useGameStore.persist.rehydrate();
    return unsubscribe;
  }, []);
  return hydrated;
}
