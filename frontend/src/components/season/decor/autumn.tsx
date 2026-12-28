import { cn } from "@/lib/utils/cn";
import { groundY, SeasonArt, TREES } from "../SeasonArt";
import { SHAPES } from "../shapes";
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

interface LeafSpot {
  x: number;
  y: number;
  scale: number;
  angle: number;
  tone: number;
}

/** Chinor bargi: markazi `(x, y)`, asl o'lchami 24. */
function PlaneLeaf({ x, y, scale, angle, tone }: LeafSpot) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale}) translate(-12 -11)`}>
      <path style={{ fill: `var(--s-leaf-${tone})` }} d={SHAPES.autumn} />
      <path
        className="fill-none stroke-(--s-leaf-vein)"
        strokeWidth="0.8"
        strokeLinecap="round"
        d="M12 4V21M12 13 7 9M12 13 17 9M12 16 8 15M12 16 16 15"
      />
    </g>
  );
}

function StuckLeaf({ tone, angle, className }: { tone: number; angle: number; className: string }) {
  return (
    <svg
      {...hidden}
      viewBox="-13 -13 26 26"
      className={cn("season-flutter absolute overflow-visible", className)}
    >
      <PlaneLeaf x={0} y={0} scale={1} angle={angle} tone={tone} />
    </svg>
  );
}

function Card({ className }: DecorProps) {
  return (
    <Frame className={className}>
      <StuckLeaf tone={1} angle={24} className="-top-4 right-6 w-9" />
      <StuckLeaf tone={2} angle={-38} className="-top-3 right-1 w-6 max-sm:hidden" />
      <Shed season="autumn" />
    </Frame>
  );
}

function Cover({ className }: DecorProps) {
  return (
    <Frame className={className}>
      <StuckLeaf tone={2} angle={-24} className="-top-4 left-2 w-8" />
      <Shed season="autumn" />
    </Frame>
  );
}

/** Navbar ostida osilgan shoxcha. */
function Navbar({ className }: DecorProps) {
  return (
    <Frame className={className}>
      <svg
        {...hidden}
        viewBox="0 0 90 56"
        className="season-sway absolute top-full right-4 -mt-0.5 w-16 overflow-visible sm:w-22"
      >
        <path
          className="fill-none stroke-(--s-art-trunk)"
          strokeWidth="2.8"
          strokeLinecap="round"
          d="M84 0C74 13 54 12 34 21 25 25 18 27 10 26M58 14C56 21 53 26 47 32M72 9C73 17 73 22 70 29"
        />
        <PlaneLeaf x={10} y={31} scale={0.85} angle={200} tone={2} />
        <PlaneLeaf x={31} y={30} scale={0.7} angle={165} tone={3} />
        <PlaneLeaf x={47} y={41} scale={0.95} angle={190} tone={1} />
        <PlaneLeaf x={70} y={37} scale={0.8} angle={168} tone={2} />
      </svg>
      <Shed season="autumn" />
    </Frame>
  );
}

function LogoLeaf({ className }: DecorProps) {
  return (
    <LogoArt className={className}>
      <PlaneLeaf x={236} y={316} scale={6.6} angle={-26} tone={2} />
    </LogoArt>
  );
}

interface PileShape {
  mound: string;
  leaves: LeafSpot[];
}

/** Xazon uyumi: gumbaz shaklidagi asos va uning ustiga sochilgan barglar. */
function leafPile(x: number, y: number, width: number, height: number): PileShape {
  const half = width / 2;
  const count = Math.round((width * height) / 95);
  const leaves = Array.from({ length: count }, (_, i) => {
    // Oltin burchak qadami: barglar tekis, lekin qatorsiz sochiladi.
    const along = ((i * 0.618) % 1) * 2 - 1;
    const lift = ((i * 0.755 + 0.2) % 1) * (1 - along ** 2);
    return {
      x: Math.round(x + along * half),
      y: Math.round(y - lift * height),
      scale: 0.72 + (i % 4) * 0.1,
      angle: (i * 83) % 360,
      tone: (i % 3) + 1,
    };
  });
  return { mound: `M${x - half} ${y + 8}Q${x} ${y - height * 2} ${x + half} ${y + 8}z`, leaves };
}

function Pile({ mound, leaves }: PileShape) {
  return (
    <>
      <path className="fill-(--s-leaf-3)" d={mound} />
      {leaves.map((leaf, index) => (
        <PlaneLeaf key={index} {...leaf} />
      ))}
    </>
  );
}

/** Bilimlar kuni: ustunga osilgan, lentali maktab qo'ng'irog'i. */
function SchoolBell({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(1.08)`} data-testid="season-bell">
      <path
        className="fill-(--s-art-trunk)"
        d="M-46-104H46V-97H-46zM-41-100H-35V8H-41zM35-100H41V8H35z"
      />
      <g className="season-ring">
        <path className="fill-none stroke-(--s-bell-edge)" strokeWidth="3" d="M0-98V-86" />
        <circle cy="-31" r="6" className="fill-(--s-bell-edge)" />
        <path
          className="fill-(--s-bell) stroke-(--s-bell-edge)"
          strokeWidth="2"
          strokeLinejoin="round"
          d="M0-86C15-86 19-74 20-60 21-48 25-42 30-36H-30C-25-42-21-48-20-60-19-74-15-86 0-86z"
        />
        <path
          className="fill-(--s-ribbon)"
          d="M0-84C-10-96-22-94-20-85-19-78-8-80 0-84 10-96 22-94 20-85 19-78 8-80 0-84zM-1-84-11-62-5-64-2-58 2-82zM1-84 11-62 5-64 3-58-1-82z"
        />
      </g>
    </g>
  );
}

const CENTER = 720;
const PILES = [
  leafPile(598, groundY(598) - 2, 104, 26),
  leafPile(850, groundY(850) - 2, 92, 22),
  leafPile(262, groundY(262) - 2, 120, 30),
  leafPile(1184, groundY(1184) - 2, 116, 28),
];
const CENTER_PILE = leafPile(CENTER, groundY(CENTER) - 2, 120, 40);

function Footer({ holiday, className }: DecorProps) {
  return (
    <SeasonArt season="autumn" low groundClassName="fill-footer-bg" className={className}>
      {PILES.map((pile) => (
        <Pile key={pile.mound} {...pile} />
      ))}
      {holiday === "knowledge-day" ? (
        <SchoolBell x={CENTER} y={groundY(CENTER)} />
      ) : (
        <Pile {...CENTER_PILE} />
      )}
    </SeasonArt>
  );
}

const EMPTY_PILE = leafPile(178, 58, 52, 16);
const NOT_FOUND_PILE = leafPile(402, 142, 110, 40);

function Empty({ className }: DecorProps) {
  return (
    <EmptyArt className={className}>
      <TREES.autumn x={42} y={62} scale={0.4} />
      <Pile {...EMPTY_PILE} />
      <path className="fill-(--s-soil)" d={SMALL_DRIFT_PATH} />
    </EmptyArt>
  );
}

function SpinLeaf({ className }: DecorProps) {
  return (
    <SpinArt className={className}>
      <PlaneLeaf x={0} y={0} scale={0.98} angle={0} tone={1} />
    </SpinArt>
  );
}

function NotFound({ className }: DecorProps) {
  return (
    <NotFoundArt className={className}>
      <TREES.autumn x={74} y={150} scale={0.86} />
      <Pile {...NOT_FOUND_PILE} />
      <path className="fill-(--s-soil)" d={DRIFT_PATH} />
    </NotFoundArt>
  );
}

export const AUTUMN_DECOR = {
  card: Card,
  cover: Cover,
  navbar: Navbar,
  logo: LogoLeaf,
  footer: Footer,
  empty: Empty,
  loading: SpinLeaf,
  notFound: NotFound,
} satisfies Record<DecorKind, unknown>;
