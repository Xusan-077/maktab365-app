/** `match` slaydi: aniqlovchi (seed'li) aralashtirish — server va mijoz render'i bir xil bo'lsin. */

function hash(text: string): number {
  let value = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    value ^= text.charCodeAt(i);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

function random(seed: number): () => number {
  let state = seed || 1;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 0..n-1 ning aralash tartibi; n > 1 da asl tartib bilan bir xil bo'lmaydi. */
export function shuffledOrder(n: number, seed: string): number[] {
  const order = Array.from({ length: n }, (_, i) => i);
  if (n < 2) return order;
  const next = random(hash(seed));
  for (let i = n - 1; i > 0; i -= 1) {
    const j = Math.floor(next() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  if (order.every((value, index) => value === index)) order.push(order.shift()!);
  return order;
}

export interface MatchState {
  /** term indeksi → juftlangan. */
  matched: ReadonlySet<number>;
  selectedTerm: number | null;
}

export type MatchResult = "matched" | "wrong" | "selected";

/** Atama tanlangan holda ta'rif bosildi: to'g'ri juft — qulflanadi. */
export function tryMatch(
  state: MatchState,
  definition: number,
): { state: MatchState; result: MatchResult | null } {
  if (state.selectedTerm === null || state.matched.has(definition)) return { state, result: null };
  if (state.selectedTerm === definition) {
    return {
      state: { matched: new Set(state.matched).add(definition), selectedTerm: null },
      result: "matched",
    };
  }
  return { state: { ...state, selectedTerm: null }, result: "wrong" };
}
