import type { ReactNode } from "react";
import type { Season } from "@/lib/season/season";
import { cn } from "@/lib/utils/cn";
import { SHAPES } from "../shapes";

export const hidden = { "aria-hidden": true, focusable: false } as const;

/** Konteynerni to'liq qoplaydigan qatlam: ichidagilar uning chetlariga joylashadi. */
export function Frame({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span aria-hidden data-season-decor className={cn("season-decor", className)}>
      {children}
    </span>
  );
}

/** Hover'da chetlardan to'kiladigan zarralar: matn ustidan emas, yon chetlardan. */
const SHED = [
  { x: "1px", delay: 0, scale: 1 },
  { x: "10px", delay: 120, scale: 0.65 },
  { x: "calc(100% - 12px)", delay: 60, scale: 1 },
  { x: "calc(100% - 18px)", delay: 200, scale: 0.65 },
];

export function Shed({ season }: { season: Season }) {
  const size = season === "winter" ? 7 : 12;
  return SHED.map(({ x, delay, scale }) => (
    <svg
      key={x}
      {...hidden}
      viewBox="0 0 24 24"
      className="season-shed"
      style={{ left: x, width: size * scale, animationDelay: `${delay}ms` }}
    >
      <path d={SHAPES[season]} />
    </svg>
  ));
}

/** Asl logo koordinatalarida (`logo-mark.svg` viewBox): kitob varaqlari x 147–528, y 317–561. */
export function LogoArt({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <svg
      {...hidden}
      data-season-decor
      viewBox="123 292 429 293"
      className={cn("pointer-events-none absolute top-0 left-0 h-full overflow-visible", className)}
    >
      {children}
    </svg>
  );
}

/** Bo'sh holat: ikonka markazda (x 88–132), bezak ikki yonida va ostida. */
export function EmptyArt({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <svg
      {...hidden}
      data-season-decor
      viewBox="0 0 220 72"
      className={cn(
        "pointer-events-none absolute -bottom-3 left-1/2 w-55 max-w-none -translate-x-1/2",
        className,
      )}
    >
      {children}
    </svg>
  );
}

/** 404: raqamlar x 150–330 da, asosi oldingi qatlamga (y ≈ 145) botib turadi. */
export function NotFoundArt({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <svg
      {...hidden}
      data-season-decor
      viewBox="0 0 480 170"
      className={cn(
        "pointer-events-none absolute -bottom-1.5 left-1/2 w-[30rem] max-w-[calc(100vw-2rem)] -translate-x-1/2",
        className,
      )}
    >
      {children}
    </svg>
  );
}

/** Yuklanish belgisi: joriy matn rangida aylanadi. */
export function SpinArt({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <svg
      {...hidden}
      data-season-decor
      viewBox="-12 -12 24 24"
      className={cn("animate-spin [animation-duration:2.6s] motion-reduce:animate-none", className)}
    >
      {children}
    </svg>
  );
}

export const DRIFT_PATH =
  "M4 160C30 138 74 142 112 146 146 134 172 142 206 144 244 136 280 146 312 142 346 136 372 146 404 143 440 138 464 148 476 160 440 169 40 169 4 160z";
export const SMALL_DRIFT_PATH =
  "M4 68C18 58 40 60 62 61 84 56 96 60 112 60 134 56 152 62 172 61 194 58 206 62 216 68 206 71 14 71 4 68z";
