/**
 * Sirli quti: har bir raqamli quti — bitta savol (savolsiz Bonus/Bomba qutilari yo'q). Qutilar
 * soni o'yinga kelgan savollar soniga teng, shuning uchun tanlangan savollarning hammasi o'ynaladi.
 */

export type BoxResult = "correct" | "wrong";

export interface BoxCell {
  /** `questions` dagi indeks. */
  question: number;
  /** Ochilgan qutining natijasi; yopiq — `null`. */
  result: BoxResult | null;
}

/** Qutilar to'ri: `n`-quti `n`-savolga bog'langan. */
export const makeBoxes = (questionCount: number): BoxCell[] =>
  Array.from({ length: Math.max(0, questionCount) }, (_, question) => ({ question, result: null }));

export const allOpened = (boxes: BoxCell[]) =>
  boxes.length > 0 && boxes.every((box) => box.result !== null);

export const openedCount = (boxes: BoxCell[]) => boxes.filter((box) => box.result !== null).length;

/** Qutini ochish (o'zgarmas). Allaqachon ochilgan quti o'zgarmaydi. */
export function openBox(boxes: BoxCell[], cell: number, result: BoxResult): BoxCell[] {
  return boxes.map((box, index) =>
    index === cell && box.result === null ? { ...box, result } : box,
  );
}

/** Eski (Bonus/Bomba bor) saqlangan holat — tiklanmaydi. */
export const isBoxBoard = (value: unknown): value is BoxCell[] =>
  Array.isArray(value) &&
  value.every(
    (box) =>
      typeof box === "object" &&
      box !== null &&
      typeof (box as BoxCell).question === "number" &&
      !("kind" in box && (box as { kind: unknown }).kind !== "question"),
  );
