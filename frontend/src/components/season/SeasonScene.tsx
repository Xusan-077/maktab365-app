import type { CSSProperties } from "react";
import type { Season } from "@/lib/season/season";
import { cn } from "@/lib/utils/cn";
import { SeasonArt } from "./SeasonArt";
import { SHAPES } from "./shapes";

/** Tasodifiy emas: server va mijoz HTML'i bir xil. [chapdan %, o'lcham px, davomiylik s, kechikish s, og'ish px] */
const PARTICLES = [
  [3, 10, 15, -2, 40],
  [10, 14, 19, -11, -36],
  [17, 8, 13, -6, 28],
  [25, 12, 21, -17, 52],
  [32, 9, 16, -1, -30],
  [41, 13, 18, -9, 34],
  [49, 8, 14, -12, -42],
  [57, 11, 20, -4, 48],
  [64, 14, 17, -14, -28],
  [71, 9, 15, -8, 38],
  [79, 12, 22, -19, -46],
  [86, 10, 16, -3, 30],
  [92, 14, 19, -13, -34],
  [97, 8, 14, -7, -24],
] as const;

const RAYS = Array.from({ length: 12 }, (_, index) => index * 30);

function Falling({ season }: { season: Season }) {
  return (
    <div className="season-effects absolute inset-0" data-testid="season-effects">
      {PARTICLES.map(([x, size, time, delay, drift]) => (
        <svg
          key={x}
          viewBox="0 0 24 24"
          fill="currentColor"
          className="season-particle"
          style={
            {
              "--x": `${x}%`,
              "--size": `${season === "winter" ? size : size * 1.4}px`,
              "--time": `${time}s`,
              "--delay": `${delay}s`,
              "--drift": `${drift}px`,
              "--turn": season === "winter" ? "0deg" : `${drift * 5}deg`,
            } as CSSProperties
          }
        >
          <path d={SHAPES[season]} />
        </svg>
      ))}
    </div>
  );
}

function Sun({ effects }: { effects: boolean }) {
  return (
    <svg
      viewBox="-100 -100 200 200"
      className="absolute right-4 bottom-[min(13rem,38cqh)] w-36 @5xl:top-32 @5xl:right-[4%] @5xl:bottom-auto @5xl:w-48 @7xl:w-64"
    >
      {effects && (
        <g
          className="season-effects season-sun-rays fill-(--s-particle)"
          data-testid="season-effects"
        >
          {RAYS.map((angle) => (
            <path key={angle} d="M-7-62H7L3-96H-3z" transform={`rotate(${angle})`} />
          ))}
        </g>
      )}
      <circle r="50" className="fill-(--s-art-sky)" />
    </svg>
  );
}

/**
 * Bosh sahifa hero foni: mavsum rangi, manzara va (yoqilgan bo'lsa) yengil CSS effekt. Suzuvchi
 * sarlavha ostidan boshlanadi (`-top-24`), layout'ga ta'sir qilmaydi.
 */
export function SeasonScene({
  season,
  effects,
  className,
}: {
  season: Season;
  effects: boolean;
  className?: string;
}) {
  return (
    <div
      aria-hidden
      data-testid="season-scene"
      className={cn(
        "season-scene bg-hero-bg pointer-events-none absolute inset-x-0 -top-24 bottom-0 overflow-hidden",
        className,
      )}
    >
      {season === "summer" && <Sun effects={effects} />}
      <SeasonArt
        season={season}
        className="absolute inset-x-0 -bottom-px h-[min(max(16rem,26.7cqw),55cqh)] w-full"
      />
      {effects && season !== "summer" && <Falling season={season} />}
    </div>
  );
}
