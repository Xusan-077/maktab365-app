import type { CSSProperties } from "react";
import { cn } from "@/lib/utils/cn";
import { SeasonArt, SPOTS } from "../SeasonArt";
import {
  DRIFT_PATH,
  EmptyArt,
  Frame,
  hidden,
  LogoArt,
  NotFoundArt,
  Shed,
  SMALL_DRIFT_PATH,
  SpinArt,
} from "./shared";
import type { DecorKind, DecorProps } from "./types";

/** Uyumlar `y = 14` chizig'ida (kartaning yuqori cheti) turadi; pastga tushgani — qor tomchisi. */
const DRIFTS = {
  left: "M1 27C0 13 8 6 20 5 34 0 54 1 66 6 82 4 94 9 108 12V17C94 20 86 17 76 19 68 25 58 20 48 19 40 26 32 21 26 20 18 22 12 24 9 30 6 34 1 33 1 27z",
  right:
    "M-1 25C0 13-8 8-20 7-34 3-46 7-58 9-68 10-76 11-84 12V17C-72 20-64 17-56 19-48 24-40 20-32 19-26 22-20 21-16 20-10 21-6 28-3 28-1 28-1 26-1 25z",
  high: "M0 12C12 11 18 3 34 2 50 1 58 9 74 12V17C60 18 52 22 40 19 26 17 14 20 0 17z",
  /** Past, lekin uzun: navbar ustida sahifa chetidan chiqib ketmaydi. */
  bank: "M0 12C16 11 26 5 46 4 66 4 78 7 92 6 112 5 122 10 140 12V17C120 21 104 18 88 21 72 24 60 19 44 20 28 21 14 18 0 17z",
  low: "M0 12C9 11 16 7 27 7 39 7 45 11 56 12V17C44 19 34 17 24 19 14 20 8 17 0 17z",
};

interface Drift {
  shape: keyof typeof DRIFTS;
  x: string;
  /** Mobilda chizilmaydi. */
  extra?: boolean;
}

/** Har qanday kenglikka: o'rtada yupqa qatlam, ustida cho'zilmaydigan uyumlar. */
function SnowCap({
  drifts,
  inset,
  className,
}: {
  drifts: Drift[];
  inset: number;
  className: string;
}) {
  return (
    <svg {...hidden} height="36" className={cn("season-snow absolute w-full", className)}>
      <g className="season-snow-cap">
        <rect x={inset} y="11" height="6" rx="3" style={{ width: `calc(100% - ${inset * 2}px)` }} />
        {drifts.map(({ shape, x, extra }) => (
          <svg key={shape + x} x={x} overflow="visible" className={cn(extra && "max-sm:hidden")}>
            <path d={DRIFTS[shape]} />
          </svg>
        ))}
      </g>
    </svg>
  );
}

const ICICLES =
  "M1 0H9L6 6 5 16 3 6zM11 0H17L15 4 14 9 13 4zM19 0H28L25 7 23 20 21 7zM30 0H36L34 4 33 8 32 4z";

/** Pastki chetning ikki burchagida osilgan sumalaklar. */
function Icicles({ left, right }: { left: string; right: string }) {
  return (
    <svg {...hidden} height="22" className="season-ice absolute inset-x-0 top-full w-full">
      <svg x={left} overflow="visible">
        <path d={ICICLES} />
      </svg>
      <svg x="100%" overflow="visible">
        <path d={ICICLES} transform={`translate(-${right}) scale(-1 1)`} />
      </svg>
    </svg>
  );
}

const CARD_DRIFTS: Drift[] = [
  { shape: "left", x: "0" },
  { shape: "high", x: "46%", extra: true },
  { shape: "right", x: "100%" },
];

function Card({ className }: DecorProps) {
  return (
    <Frame className={className}>
      <SnowCap drifts={CARD_DRIFTS} inset={14} className="-top-3.5" />
      <Icicles left="18" right="18" />
      <Shed season="winter" />
    </Frame>
  );
}

function Cover({ className }: DecorProps) {
  return (
    <Frame className={className}>
      <SnowCap
        drifts={[
          { shape: "low", x: "34%" },
          { shape: "right", x: "100%" },
        ]}
        inset={3}
        className="-top-4"
      />
      <Shed season="winter" />
    </Frame>
  );
}

/** Chapda logo qalpoqchasi bor: u yerda qor yupqa. */
function Navbar({ className }: DecorProps) {
  return (
    <Frame className={className}>
      <SnowCap
        drifts={[
          { shape: "bank", x: "17%", extra: true },
          { shape: "low", x: "34%", extra: true },
          { shape: "bank", x: "44%" },
          { shape: "low", x: "62%", extra: true },
          { shape: "bank", x: "73%", extra: true },
          { shape: "right", x: "100%" },
        ]}
        inset={4}
        className="-top-4"
      />
      <Icicles left="10" right="10" />
      <Shed season="winter" />
    </Frame>
  );
}

/** Varaqlar ustida qor, chap burchakda qalpoqcha. */
function LogoSnow({ className }: DecorProps) {
  return (
    <LogoArt className={className}>
      <g className="fill-(--s-snow) stroke-(--s-snow-edge)" strokeWidth="7" strokeLinejoin="round">
        <path d="M192 344C186 308 210 298 238 300 278 300 318 320 334 366 332 392 318 392 312 372 302 352 290 350 282 362 272 376 262 362 258 348 246 338 236 344 230 356 220 366 208 352 192 344z" />
        <path d="M338 380C340 336 376 308 420 300 440 296 462 296 468 314 468 336 452 342 440 336 426 332 420 344 412 356 400 362 394 350 384 350 370 358 368 372 362 388 350 402 338 398 338 380z" />
        <path d="M468 332C464 300 482 294 504 294 528 294 540 306 536 330 532 348 520 344 514 334 508 344 502 356 492 350 488 338 478 344 470 344 468 332z" />
      </g>
      <SantaCap transform="translate(172 340) rotate(-14) scale(1.12)" />
    </LogoArt>
  );
}

function SantaCap({ transform }: { transform: string }) {
  return (
    <g transform={transform}>
      <path
        className="fill-(--s-red)"
        d="M-52-14C-52-74-24-116 24-118 66-118 92-92 96-56 80-74 64-76 54-66 58-46 56-28 52-14z"
      />
      <path
        className="fill-(--s-red-deep)"
        d="M96-56C80-74 64-76 54-66 40-84 20-92 4-90 34-108 80-96 96-56z"
      />
      <g className="fill-(--s-snow) stroke-(--s-snow-edge)" strokeWidth="6">
        <rect x="-64" y="-26" width="128" height="34" rx="17" />
        <circle cx="96" cy="-46" r="20" />
      </g>
    </g>
  );
}

/** Qorbobo: boshida do'ppi, bo'ynida sharf. Asosi `(x, y)` da. */
function Snowman({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path
        className="fill-none stroke-(--s-art-trunk)"
        strokeWidth="3.5"
        strokeLinecap="round"
        d="M-20-54-44-74M-36-67-46-64M20-54 44-74M36-67 46-64"
      />
      <g className="fill-(--s-snow) stroke-(--s-snow-edge)" strokeWidth="2">
        <circle cy="-20" r="27" />
        <circle cy="-53" r="20" />
        <circle cy="-82" r="16" />
      </g>
      <path
        className="fill-(--s-red)"
        d="M-16-72Q0-62 16-72L17-65Q0-54-17-65zM6-64 15-66 18-42 8-41z"
      />
      <g className="fill-(--s-coal)">
        <path d="M-15-91-12-106Q0-111 12-106L15-91Q0-87-15-91z" />
        <circle cx="-6" cy="-83" r="2" />
        <circle cx="6" cy="-83" r="2" />
        <circle cy="-52" r="2.2" />
        <circle cy="-43" r="2.2" />
      </g>
      <path
        className="fill-none stroke-(--s-snow)"
        strokeWidth="1.8"
        strokeLinecap="round"
        d="M-7-94Q-9-100-5-102-3-98-7-94M5-94Q3-100 7-102 9-98 5-94"
      />
      <path className="fill-(--s-carrot)" d="M-1-80 15-76-1-74.5z" />
    </g>
  );
}

/** Ip archalarga ilingan, o'rtadagi ikki uchini qorbobo ushlab turadi (tanasi oldidan o'tmaydi). */
const SNOWMAN = { x: 716, y: 304, scale: 1.05 };
const GARLAND_KNOTS: [number, number][] = [
  [0, 176],
  ...SPOTS.slice(0, 4).map(({ x, y, scale }): [number, number] => [x, y - 90 * scale]),
  [SNOWMAN.x - 48, SNOWMAN.y - 78],
  [SNOWMAN.x + 48, SNOWMAN.y - 78],
  ...SPOTS.slice(4).map(({ x, y, scale }): [number, number] => [x, y - 90 * scale]),
  [1440, 176],
];
const SAG = 0.16;
const BULB_STEP = 24;

const SWAGS = GARLAND_KNOTS.slice(1).flatMap(([x2, y2], index) => {
  const [x1, y1] = GARLAND_KNOTS[index];
  if (x1 < SNOWMAN.x && x2 > SNOWMAN.x) return [];
  const mid: [number, number] = [(x1 + x2) / 2, (y1 + y2) / 2 + (x2 - x1) * SAG];
  const count = Math.round((x2 - x1) / BULB_STEP);
  const bulbs = Array.from({ length: count }, (_, i) => {
    const t = (i + 0.5) / count;
    const at = (axis: 0 | 1) =>
      Math.round(
        (1 - t) ** 2 * GARLAND_KNOTS[index][axis] +
          2 * t * (1 - t) * mid[axis] +
          t ** 2 * GARLAND_KNOTS[index + 1][axis],
      );
    return [at(0), at(1)] as const;
  });
  return { path: `M${x1} ${y1}Q${mid[0]} ${mid[1]} ${x2} ${y2}`, bulbs };
});
const BULBS = SWAGS.flatMap((swag) => swag.bulbs);

/** Yangi yil girlyandasi: archadan archaga, tekis rangli chiroqlar navbat bilan yonadi. */
function Garland() {
  return (
    <g data-testid="season-garland">
      <path
        className="fill-none stroke-(--s-art-trunk)"
        strokeWidth="1.8"
        d={SWAGS.map((swag) => swag.path).join("")}
      />
      {BULBS.map(([x, y], index) => (
        <ellipse
          key={x}
          cx={x}
          cy={y + 6}
          rx="4.2"
          ry="5.6"
          className="season-bulb"
          style={
            {
              fill: `var(--s-bulb-${(index % 4) + 1})`,
              animationDelay: `${(index % 4) * -0.6}s`,
            } as CSSProperties
          }
        />
      ))}
    </g>
  );
}

function Footer({ holiday, className }: DecorProps) {
  return (
    <SeasonArt season="winter" low groundClassName="fill-footer-bg" className={className}>
      <Snowman {...SNOWMAN} />
      {holiday === "new-year" && <Garland />}
    </SeasonArt>
  );
}

function Fir({ x, y, scale }: { x: number; y: number; scale: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path className="fill-(--s-art-trunk)" d="M-5-24H5V0H-5z" />
      <path
        className="fill-(--s-art-tree)"
        d="M0-150 30-98H16L42-58H22L52-16H-52L-22-58H-42L-16-98H-30z"
      />
      <path
        className="fill-(--s-snow)"
        d="M0-150 17-121Q8-114 0-122-8-114-17-121zM-22-84-16-98H16L25-84Q12-74 0-84-12-74-22-84zM-30-45-22-58H22L31-45Q16-34 0-45-16-34-30-45z"
      />
    </g>
  );
}

/** Bo'sh holat: ikonka qor uyumida, yonida archa va qorbobo. */
function Empty({ className }: DecorProps) {
  return (
    <EmptyArt className={className}>
      <Fir x={34} y={62} scale={0.34} />
      <Fir x={58} y={64} scale={0.22} />
      <Snowman x={182} y={64} scale={0.52} />
      <path
        className="fill-(--s-snow) stroke-(--s-snow-edge)"
        strokeWidth="1.2"
        d={SMALL_DRIFT_PATH}
      />
    </EmptyArt>
  );
}

const ARMS = [0, 60, 120, 180, 240, 300];

function Snowflake({ className }: DecorProps) {
  return (
    <SpinArt className={className}>
      <g
        className="fill-none stroke-current"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {ARMS.map((angle) => (
          <path key={angle} transform={`rotate(${angle})`} d="M0 0V-10.5M-2.8-8.6 0-6 2.8-8.6" />
        ))}
      </g>
    </SpinArt>
  );
}

/** 404: raqamlar qorga botgan, yonida yo'ldan adashgan qorbobo. */
function NotFound({ className }: DecorProps) {
  return (
    <NotFoundArt className={className}>
      <Fir x={52} y={146} scale={0.82} />
      <Fir x={104} y={150} scale={0.46} />
      <Snowman x={412} y={150} scale={1.12} />
      <path className="fill-(--s-snow) stroke-(--s-snow-edge)" strokeWidth="1.6" d={DRIFT_PATH} />
    </NotFoundArt>
  );
}

export const WINTER_DECOR = {
  card: Card,
  cover: Cover,
  navbar: Navbar,
  logo: LogoSnow,
  footer: Footer,
  empty: Empty,
  loading: Snowflake,
  notFound: NotFound,
} satisfies Record<DecorKind, unknown>;
