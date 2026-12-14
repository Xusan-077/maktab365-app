/** Yetakchiga nisbatan XP ulushi — ro'yxat qatori tagidagi ingichka chiziq (faqat `transform`). */
export function ScoreBar({ score, max }: { score: number; max: number }) {
  const ratio = max > 0 ? Math.min(1, score / max) : 0;
  return (
    <span aria-hidden className="bg-subtle mt-1.5 block h-1.5 overflow-hidden rounded-full">
      <span
        className="bg-primary-600 block h-full origin-left rounded-full motion-safe:animate-[score-fill_0.7s_ease-out_both]"
        style={{ transform: `scaleX(${ratio})` }}
      />
    </span>
  );
}
