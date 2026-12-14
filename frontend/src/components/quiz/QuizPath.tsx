import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import "@/components/book-map/book-map.css";
import "./quiz.css";

const ROW_Y = [62, 38];
const point = (index: number, total: number) => ({
  x: ((index + 0.5) / total) * 100,
  y: ROW_Y[index % 2],
});

/**
 * Xarita uslubidagi yo'l: har savol — nuqta, o'quvchi nishoni (`marker`) joriy savolda turadi va
 * javobdan keyin oldinga yuradi (faqat `transform`).
 */
export function QuizPath({
  total,
  answers,
  marker,
  label,
}: {
  total: number;
  answers: readonly boolean[];
  marker: ReactNode;
  label: string;
}) {
  const points = Array.from({ length: total }, (_, i) => point(i, total));
  const here = points[Math.min(answers.length, total - 1)];
  const line = points.map(({ x, y }, i) => `${i ? "L" : "M"}${x} ${y}`).join("");

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={answers.length}
      className="map-world border-ds-line relative h-32 overflow-hidden rounded-3xl border"
    >
      <div className="absolute inset-x-2 inset-y-0">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="size-full" aria-hidden>
          <path
            d={line}
            fill="none"
            className="map-trail"
            strokeWidth={6}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {points.map(({ x, y }, i) => (
          <span
            key={i}
            data-testid="quiz-dot"
            data-state={
              i < answers.length
                ? answers[i]
                  ? "right"
                  : "wrong"
                : i === answers.length
                  ? "current"
                  : "todo"
            }
            className={cn("quiz-dot absolute size-4 rounded-full sm:size-5")}
            style={{ left: `${x}%`, top: `${y}%` }}
          />
        ))}
        <div
          className="quiz-marker pointer-events-none absolute inset-0"
          style={{ transform: `translate(${here.x}%, ${here.y}%)` }}
        >
          <span className="absolute top-0 left-0 -translate-x-1/2 -translate-y-[85%]">
            {marker}
          </span>
        </div>
      </div>
    </div>
  );
}
