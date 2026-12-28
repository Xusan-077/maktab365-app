import type { ReactNode } from "react";
import type { Season } from "@/lib/season/season";
import { cn } from "@/lib/utils/cn";

interface TreeProps {
  x: number;
  y: number;
  scale: number;
}

const place = ({ x, y, scale }: TreeProps) => `translate(${x} ${y}) scale(${scale})`;

/** Qish: qor bosgan archa. */
function Juniper(props: TreeProps) {
  return (
    <g transform={place(props)}>
      <path className="fill-(--s-art-trunk)" d="M-5-24H5V0H-5z" />
      <path
        className="fill-(--s-art-tree)"
        d="M0-150 30-98H16L42-58H22L52-16H-52L-22-58H-42L-16-98H-30z"
      />
      <path
        className="fill-(--s-art-bloom)"
        d="M0-150 17-121Q8-114 0-122-8-114-17-121zM-22-84-16-98H16L25-84Q12-74 0-84-12-74-22-84zM-30-45-22-58H22L31-45Q16-34 0-45-16-34-30-45z"
      />
    </g>
  );
}

/** Bahor: gullagan o'rik. */
function Apricot(props: TreeProps) {
  return (
    <g transform={place(props)}>
      <path
        className="fill-none stroke-(--s-art-trunk)"
        strokeWidth="9"
        strokeLinecap="round"
        d="M0 0Q-4-34 0-62M0-50-30-88M0-42 32-82M0-60 4-104"
      />
      <g className="fill-(--s-art-tree)">
        <circle cx="-34" cy="-94" r="27" />
        <circle cx="36" cy="-90" r="28" />
        <circle cx="2" cy="-118" r="34" />
        <circle cx="0" cy="-86" r="22" />
      </g>
      <g className="fill-(--s-art-bloom)">
        <circle cx="-42" cy="-102" r="7" />
        <circle cx="-22" cy="-86" r="6" />
        <circle cx="-8" cy="-130" r="8" />
        <circle cx="16" cy="-112" r="6" />
        <circle cx="30" cy="-98" r="8" />
        <circle cx="46" cy="-82" r="6" />
        <circle cx="4" cy="-90" r="6" />
      </g>
    </g>
  );
}

/** Yoz: terak. */
function Poplar(props: TreeProps) {
  return (
    <g transform={place(props)}>
      <path className="fill-(--s-art-trunk)" d="M-4-34H4V0H-4z" />
      <path className="fill-(--s-art-tree)" d="M0-178C22-140 25-62 0-18-25-62-22-140 0-178z" />
      <path className="fill-(--s-art-bloom)" d="M0-178C22-140 25-62 0-18 8-66 9-130 0-178z" />
    </g>
  );
}

/** Kuz: chinor. */
function Plane(props: TreeProps) {
  return (
    <g transform={place(props)}>
      <path
        className="fill-none stroke-(--s-art-trunk)"
        strokeWidth="11"
        strokeLinecap="round"
        d="M0 0V-66M0-40-30-76M0-34 32-70"
      />
      <g className="fill-(--s-art-tree)">
        <circle cx="-38" cy="-84" r="30" />
        <circle cx="38" cy="-80" r="31" />
        <circle cx="0" cy="-112" r="40" />
      </g>
      <g className="fill-(--s-art-bloom)">
        <circle cx="-26" cy="-106" r="19" />
        <circle cx="24" cy="-92" r="22" />
      </g>
    </g>
  );
}

export const TREES = { winter: Juniper, spring: Apricot, summer: Poplar, autumn: Plane } as const;

/** Tor ekranda faqat o'rta qism (x ≈ 450–990) ko'rinadi: ikki daraxt o'sha yerda. */
export const SPOTS: TreeProps[] = [
  { x: 80, y: 262, scale: 1.15 },
  { x: 205, y: 250, scale: 0.8 },
  { x: 330, y: 268, scale: 0.6 },
  { x: 500, y: 262, scale: 0.75 },
  { x: 935, y: 258, scale: 0.7 },
  { x: 1120, y: 262, scale: 0.62 },
  { x: 1245, y: 250, scale: 0.9 },
  { x: 1370, y: 262, scale: 1.2 },
];

/** Oldingi qatlamning yuqori cheti: `[x0, y0, cx, cy, x1, y1]` kvadratik bo'laklar. */
const GROUND = [
  [0, 285, 240, 235, 520, 278],
  [520, 278, 800, 321, 1000, 272],
  [1000, 272, 1200, 223, 1440, 270],
] as const;
const GROUND_PATH = `M0 285${GROUND.map(([, , cx, cy, x, y]) => `Q${cx} ${cy} ${x} ${y}`).join("")}V321H0z`;

/** `x` dagi yer balandligi: o't, gul va barglar shu chiziqda turadi. */
export function groundY(x: number): number {
  const [x0, y0, cx, cy, x1, y1] = GROUND.find((part) => x <= part[4]) ?? GROUND[2];
  const a = x0 - 2 * cx + x1;
  const b = 2 * (cx - x0);
  const t = (-b + Math.sqrt(b * b - 4 * a * (x0 - x))) / (2 * a);
  return Math.round((1 - t) ** 2 * y0 + 2 * t * (1 - t) * cy + t ** 2 * y1);
}

/** Mavsum manzarasi (bezak): tepaliklar va mahalliy daraxtlar, tekis ranglar `seasons.css` dan. */
export function SeasonArt({
  season,
  low = false,
  bare = false,
  groundClassName = "fill-background",
  className,
  children,
}: {
  season: Season;
  /** Past lenta (footer usti): daraxtlar kichik, osmon qismi kesilgan. */
  low?: boolean;
  /** Daraxtlarsiz (dengiz manzarasi). */
  bare?: boolean;
  /** Eng oldingi qatlam ostidagi bo'lim foniga singib ketadi. */
  groundClassName?: string;
  className?: string;
  /** Daraxtlar bilan oldingi qatlam orasidagi qo'shimcha shakllar. */
  children?: ReactNode;
}) {
  const Tree = TREES[season];
  return (
    <svg
      viewBox={low ? "0 112 1440 208" : "0 0 1440 320"}
      preserveAspectRatio="xMidYMax slice"
      aria-hidden
      focusable="false"
      data-season-art={season}
      className={cn("pointer-events-none", className)}
    >
      <path
        className="fill-(--s-art-far)"
        d="M0 190Q180 90 380 170T760 160 1120 150 1440 180V320H0z"
      />
      <path
        className="fill-(--s-art-near)"
        d="M0 235Q220 190 460 240T900 225 1250 220 1440 235V320H0z"
      />
      {!bare &&
        SPOTS.map((spot) => (
          <Tree key={spot.x} {...spot} scale={low ? spot.scale * 0.6 : spot.scale} />
        ))}
      {children}
      <path className={groundClassName} d={GROUND_PATH} />
    </svg>
  );
}
