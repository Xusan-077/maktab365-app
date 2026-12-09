import type { TeacherGameFormValues } from "@/lib/validation/teacher-game";

/**
 * Ustoz o'yin formasining qoralamasi: sahifa yangilansa yoki brauzer yopilsa, yozilgan savollar
 * yo'qolmasin. Faqat shu qurilmada (`localStorage`), foydalanuvchi va o'yin bo'yicha alohida;
 * muvaffaqiyatli saqlangach yoki «Boshidan boshlash» bosilganda o'chadi.
 */
export const DRAFT_PREFIX = "maktab365-teacher-game-draft";
export const DRAFT_TTL_MS = 30 * 24 * 60 * 60 * 1000;

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const defaultStore = (): Store | null => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
};

/** `gameId` yo'q — yangi o'yin. */
export const draftKey = (userId: string, gameId?: string) =>
  `${DRAFT_PREFIX}:${userId}:${gameId ?? "new"}`;

export function saveDraft(
  key: string,
  values: TeacherGameFormValues,
  now = Date.now(),
  store: Store | null = defaultStore(),
): boolean {
  if (!store) return false;
  try {
    store.setItem(key, JSON.stringify({ at: now, values }));
    return true;
  } catch {
    return false; // joy tugagan yoki maxfiy rejim: qoralamasiz davom etamiz
  }
}

/** Qoralamani o'qiydi; muddati o'tgan yoki buzuq bo'lsa o'chiradi va `null` qaytaradi. */
export function loadDraft(
  key: string,
  now = Date.now(),
  store: Store | null = defaultStore(),
): TeacherGameFormValues | null {
  if (!store) return null;
  try {
    const raw = store.getItem(key);
    if (raw === null) return null;
    const parsed = JSON.parse(raw) as { at?: unknown; values?: unknown };
    const values = parsed.values as TeacherGameFormValues | undefined;
    const valid =
      typeof parsed.at === "number" &&
      now - parsed.at <= DRAFT_TTL_MS &&
      values !== undefined &&
      typeof values.title === "string" &&
      Array.isArray(values.questions);
    if (!valid) {
      store.removeItem(key);
      return null;
    }
    return values;
  } catch {
    return null;
  }
}

export function clearDraft(key: string, store: Store | null = defaultStore()): void {
  try {
    store?.removeItem(key);
  } catch {
    // e'tiborsiz: qoralama qolib ketishi zarar qilmaydi
  }
}

/** Qoralama boshlang'ich holatdan farq qiladimi (bo'sh forma qoralama bo'lmaydi). */
export const isMeaningfulDraft = (draft: TeacherGameFormValues, initial: TeacherGameFormValues) =>
  JSON.stringify(draft) !== JSON.stringify(initial);
