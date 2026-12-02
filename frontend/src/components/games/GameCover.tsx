import type { GameId } from "@/lib/games/config";
import { cn } from "@/lib/utils/cn";

/**
 * O'yin kartasining rasmi (`public/games/covers/<id>.webp`, shaffof fon — karta rangi
 * `--game-soft` ko'rinadi). Hover'da yengil kattalashadi, tanlanganda sakraydi.
 */
export function GameCover({
  game,
  active,
  className,
}: {
  game: GameId;
  active: boolean;
  className?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- tayyor siqilgan WebP (≤720px), optimizatsiya shart emas
    <img
      key={active ? "on" : "off"}
      src={`/games/covers/${game}.webp`}
      alt=""
      aria-hidden
      draggable={false}
      decoding="async"
      className={cn(
        "size-full object-contain drop-shadow-[0_6px_10px_rgb(0_0_0/0.12)] transition-transform duration-300 select-none group-hover:scale-[1.05] motion-reduce:transition-none motion-reduce:group-hover:scale-100",
        active && "game-anim-pop scale-[1.05] [animation-duration:.45s]",
        className,
      )}
    />
  );
}
