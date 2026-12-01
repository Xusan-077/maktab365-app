import { useEffect, useState } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { GameQuestion, GameTopic } from "@/lib/games/api";
import { allOpened, makeBoxes, openBox, type BoxCell, type BoxResult } from "@/lib/games/box";
import { isGameId, type GameId } from "@/lib/games/config";
import { pullRope, ROPE_SECONDS, ropeWinner } from "@/lib/games/rope";
import {
  applyAnswer,
  applyBonus,
  nextTurn,
  POINTS_CORRECT,
  type TeamResult,
} from "@/lib/games/scoring";

export const GAME_STORAGE_KEY = "maktab365-game";

export interface GameSetup {
  game: GameId;
  topic: GameTopic;
  teamNames: string[];
  questionCount: number;
  questions: GameQuestion[];
  /** Kirgan foydalanuvchida server sessiyasi; mehmonda `null`. */
  sessionId: string | null;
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
  questions: GameQuestion[];
  /** Jamoalar natijasi (nom, ball, to'g'ri javoblar, jami). */
  scores: TeamResult[];
  /** Navbatdagi jamoa indeksi. */
  turn: number;
  /** Omad charhi: keyingi savol indeksi. */
  index: number;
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
  /** Navbatdagi jamoaga savolsiz ball (Bonus/Bomba). */
  bonus: (delta: number) => void;
  /** Sirli quti: qutini natija bilan ochadi. */
  openBox: (cell: number, result: BoxResult) => void;
  /** Omad charhi: yangi burilish burchagi. */
  spin: (rotation: number) => void;
  /**
   * Navbat keyingi jamoaga. Quti: hamma quti ochilsa o'yin tugaydi. Charx: `consumed` bo'lsa
   * savol sarflangan — savollar tugasa o'yin tugaydi.
   */
  next: (consumed?: boolean) => void;
  /** Arqon tortish: jamoa javobi — to'g'ri bo'lsa arqon tortiladi, jamoaga yangi savol. */
  ropeAnswer: (team: 0 | 1, correct: boolean) => void;
  /** Arqon taymerini to'xtatadi (rasm oynasi ochildi); takroriy chaqiruv e'tiborsiz. */
  pauseRope: () => void;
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
  questions: [],
  scores: [],
  turn: 0,
  index: 0,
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
      start: (setup) =>
        set({
          game: setup.game,
          topic: setup.topic,
          questionCount: setup.questionCount,
          questions: setup.questions,
          scores: setup.teamNames.map((name) => ({ name, score: 0, correct: 0, total: 0 })),
          turn: 0,
          index: 0,
          boxes: setup.game === "sirli-quti" ? makeBoxes(setup.questionCount) : [],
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
        }),
      answer: (correct, points = POINTS_CORRECT) =>
        set((state) => ({ scores: applyAnswer(state.scores, state.turn, correct, points) })),
      noteFastest: (team, ms) => {
        const seconds = Math.max(1, Math.round(ms / 1000));
        const { fastest } = get();
        if (!fastest || seconds < fastest.seconds) set({ fastest: { team, seconds } });
      },
      bonus: (delta) => set((state) => ({ scores: applyBonus(state.scores, state.turn, delta) })),
      openBox: (cell, result) => set((state) => ({ boxes: openBox(state.boxes, cell, result) })),
      spin: (rotation) => set({ rotation }),
      next: (consumed = true) => {
        const { game, index, questions, turn, scores, boxes } = get();
        if (game === "sirli-quti" && allOpened(boxes)) return get().finish();
        const nextIndex = game === "omad-charhi" && consumed ? index + 1 : index;
        if (game === "omad-charhi" && nextIndex >= questions.length) {
          set({ index: nextIndex });
          return get().finish();
        }
        set({ index: nextIndex, turn: nextTurn(turn, scores.length) });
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
        questions,
        scores,
        turn,
        index,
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
        questions,
        scores,
        turn,
        index,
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
