import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export const TOPIC_PROGRESS_STORAGE_KEY = "maktab365-topic-progress";

interface TopicProgressState {
  /** `{ [bookId]: o'qilgan betlar }` — mavzu to'liq o'qilganini aniqlash uchun. */
  seen: Record<string, number[]>;
  /** `{ [bookId]: tugatilgan mavzular }`. Kirgan foydalanuvchida — serverga hali yuborilmaganlari. */
  done: Record<string, string[]>;
  see: (bookId: string, pages: readonly number[]) => void;
  complete: (bookId: string, topicIds: readonly string[]) => void;
  /** Serverga yuborilgan yozuvlarni olib tashlaydi. */
  synced: (bookId: string, topicIds: readonly string[]) => void;
  /** Hisobdan chiqishda: umumiy kompyuterda boshqa o'quvchiga o'tmasin. */
  reset: () => void;
}

const union = <T>(a: readonly T[] = [], b: readonly T[]) => [...new Set([...a, ...b])];

export const useTopicProgressStore = create<TopicProgressState>()(
  persist(
    (set) => ({
      seen: {},
      done: {},
      see: (bookId, pages) =>
        set((s) => ({ seen: { ...s.seen, [bookId]: union(s.seen[bookId], pages) } })),
      complete: (bookId, topicIds) =>
        set((s) => ({ done: { ...s.done, [bookId]: union(s.done[bookId], topicIds) } })),
      synced: (bookId, topicIds) =>
        set((s) => ({
          done: {
            ...s.done,
            [bookId]: (s.done[bookId] ?? []).filter((id) => !topicIds.includes(id)),
          },
        })),
      reset: () => set({ seen: {}, done: {} }),
    }),
    {
      name: TOPIC_PROGRESS_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ seen: state.seen, done: state.done }),
      skipHydration: true,
    },
  ),
);
