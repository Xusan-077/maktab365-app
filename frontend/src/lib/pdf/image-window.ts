/** Rasm yo'lida DOM'da turadigan bet rasmlari (≤ `MAX_PAGE_IMAGES`): eski qurilmalarda xotira. */

export const MAX_PAGE_IMAGES = 5;

/** Ko'rinayotgan betlar, so'ng keyingi 2 tasi, so'ng oldingi 1 tasi — chegaragacha. */
export function imagePages(visible: readonly number[], total: number): Set<number> {
  const first = Math.min(...visible);
  const last = Math.max(...visible);
  const wanted = [...visible, last + 1, last + 2, first - 1];
  return new Set(wanted.filter((page) => page >= 1 && page <= total).slice(0, MAX_PAGE_IMAGES));
}
