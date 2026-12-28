import { cn } from "@/lib/utils/cn";
import { groundY, SeasonArt } from "../SeasonArt";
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

const RAYS = Array.from({ length: 10 }, (_, index) => index * 36);

/** Radiusi 11 (nurlari bilan). */
function Sun() {
  return (
    <>
      <g className="season-turn fill-(--s-sun-ray)">
        {RAYS.map((angle) => (
          <path key={angle} d="M-1.7-7.4H1.7L.8-11.2H-.8z" transform={`rotate(${angle})`} />
        ))}
      </g>
      <circle r="6.2" className="fill-(--s-sun) stroke-(--s-sun-ray)" strokeWidth="0.8" />
    </>
  );
}

function CornerSun({ className }: { className: string }) {
  return (
    <svg {...hidden} viewBox="-12 -12 24 24" className={cn("absolute overflow-visible", className)}>
      <Sun />
    </svg>
  );
}

function Card({ className }: DecorProps) {
  return (
    <Frame className={className}>
      <CornerSun className="-top-5 -right-4 w-12 max-sm:w-10" />
      <Shed season="summer" />
    </Frame>
  );
}

function Cover({ className }: DecorProps) {
  return (
    <Frame className={className}>
      <CornerSun className="-top-5 -left-4 w-9" />
      <Shed season="summer" />
    </Frame>
  );
}

/** Pastki chetida mayda to'lqin, burchakda quyosh. */
function Navbar({ className }: DecorProps) {
  return (
    <Frame className={className}>
      <span className="season-wave" />
      <CornerSun className="-top-2.5 -right-2.5 w-9" />
    </Frame>
  );
}

const LENS = "M-60-34H60C66 8 44 42 4 42-40 42-64 10-60-34z";

/** Kitobga quyosh ko'zoynagi. */
function LogoShades({ className }: DecorProps) {
  return (
    <LogoArt className={className}>
      <g
        className="fill-(--s-shades) stroke-(--s-shades-edge)"
        strokeWidth="9"
        strokeLinejoin="round"
      >
        <path d="M160 374H510V390H160z" />
        <path d={LENS} transform="translate(256 412) scale(1.12)" />
        <path d={LENS} transform="translate(414 412) scale(-1.12 1.12)" />
      </g>
      <path
        className="fill-none stroke-(--s-sun)"
        strokeWidth="13"
        strokeLinecap="round"
        d="M222 402 238 432M246 398 256 416M392 402 408 432M416 398 426 416"
      />
    </LogoArt>
  );
}

/** Soyabon: ustuni `(x, y)` da. */
function Parasol({ x, y, scale }: { x: number; y: number; scale: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale}) rotate(-9)`}>
      <path className="fill-(--s-art-trunk)" d="M-2-96H2V6H-2z" />
      <path className="fill-(--s-parasol)" d="M-58-62C-52-94-28-108 0-108S52-94 58-62z" />
      <path
        className="fill-(--s-foam)"
        d="M-36-62C-33-88-18-104 0-108-7-94-11-78-12-62zM36-62C33-88 18-104 0-108 7-94 11-78 12-62z"
      />
      <circle cy="-109" r="3.5" className="fill-(--s-parasol)" />
    </g>
  );
}

function Ball({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g transform={`translate(${x} ${y - r}) scale(${r / 10}) rotate(18)`}>
      <circle r="10" className="fill-(--s-foam) stroke-(--s-sea-near)" strokeWidth="1.2" />
      <path
        className="fill-(--s-parasol)"
        d="M0-10C-7-6-7 6 0 10-6 10-10 5-10 0S-6-10 0-10zM0-10C5-5 5 5 0 10 3 10 5.5 9 7 7 4 3 4-3 7-7 5.5-9 3-10 0-10z"
      />
    </g>
  );
}

function Boat({ x, y, scale }: { x: number; y: number; scale: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} className="season-bob">
      <path
        className="fill-(--s-foam) stroke-(--s-sea-near)"
        strokeWidth="1.2"
        d="M2-52C20-44 27-26 28-12H2zM-3-44V-12H-20C-16-26-10-36-3-44z"
      />
      <path className="fill-(--s-parasol)" d="M-28-8H34C30 4 22 8 14 8H-14C-22 8-27 2-28-8z" />
    </g>
  );
}

/** Ekrandan kengroq chiziladi: ohista siljiganda cheti ko'rinmaydi. */
function wave(y: number, height: number, step: number): string {
  const count = Math.ceil(1560 / step);
  return `M-60 ${y}${`q${step / 2} ${-height * 2} ${step} 0`.repeat(count)}V321H-60z`;
}
const SEA_FAR = wave(214, 5, 120);
const SEA_NEAR = wave(244, 7, 90);
const FOAM_LINE = `M0 ${groundY(0) - 8}${Array.from({ length: 48 }, (_, index) => {
  const x = (index + 1) * 30;
  return `Q${x - 15} ${groundY(x - 15) - (index % 2 ? 15 : 7)} ${x} ${groundY(x) - 8}`;
}).join("")}V321H0z`;

function Footer({ className }: DecorProps) {
  return (
    <SeasonArt season="summer" low bare groundClassName="fill-footer-bg" className={className}>
      <path className="season-tide fill-(--s-sea-far)" d={SEA_FAR} />
      <Boat x={880} y={222} scale={0.8} />
      <Boat x={236} y={218} scale={0.62} />
      <path className="season-tide season-tide-back fill-(--s-sea-near)" d={SEA_NEAR} />
      <path className="fill-(--s-foam)" d={FOAM_LINE} />
      <Parasol x={560} y={groundY(560) + 6} scale={1} />
      <Ball x={632} y={groundY(632) + 3} r={11} />
      <Parasol x={1180} y={groundY(1180) + 6} scale={1.1} />
      <Ball x={100} y={groundY(100) + 3} r={12} />
    </SeasonArt>
  );
}

function Empty({ className }: DecorProps) {
  return (
    <EmptyArt className={className}>
      <Parasol x={48} y={62} scale={0.52} />
      <Ball x={78} y={63} r={6} />
      <g transform="translate(180 24) scale(1.5)">
        <Sun />
      </g>
      <path className="fill-(--s-sand)" d={SMALL_DRIFT_PATH} />
    </EmptyArt>
  );
}

function SpinSun({ className }: DecorProps) {
  return (
    <SpinArt className={className}>
      <Sun />
    </SpinArt>
  );
}

function NotFound({ className }: DecorProps) {
  return (
    <NotFoundArt className={className}>
      <g transform="translate(416 48) scale(3)">
        <Sun />
      </g>
      <Parasol x={78} y={152} scale={1.15} />
      <Ball x={138} y={150} r={11} />
      <Boat x={404} y={142} scale={0.72} />
      <path className="fill-(--s-sand)" d={DRIFT_PATH} />
    </NotFoundArt>
  );
}

export const SUMMER_DECOR = {
  card: Card,
  cover: Cover,
  navbar: Navbar,
  logo: LogoShades,
  footer: Footer,
  empty: Empty,
  loading: SpinSun,
  notFound: NotFound,
} satisfies Record<DecorKind, unknown>;
