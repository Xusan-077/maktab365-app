import { cn } from "@/lib/utils/cn";
import { groundY, SeasonArt, TREES } from "../SeasonArt";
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

const PETALS = [0, 72, 144, 216, 288];

/** Besh bargli o'rik guli, radiusi ~10. */
function Blossom({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <g className="fill-(--s-petal) stroke-(--s-petal-deep)" strokeWidth="0.7">
        {PETALS.map((angle) => (
          <circle key={angle} cy="-5.6" r="4.6" transform={`rotate(${angle})`} />
        ))}
      </g>
      <circle r="2.8" className="fill-(--s-pollen)" />
    </g>
  );
}

const LEAF = "M0 0C3-8 11-11 19-8 15-1 8 3 0 0z";

function Leaf({ x, y, angle, scale = 1 }: { x: number; y: number; angle: number; scale?: number }) {
  return (
    <path
      className="fill-(--s-leaf)"
      d={LEAF}
      transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale})`}
    />
  );
}

/** Gullagan novda: `(100, 14)` burchakdan chapga, chet bo'ylab o'sadi. */
function Branch({ className }: { className?: string }) {
  return (
    <svg
      {...hidden}
      viewBox="0 0 112 44"
      className={cn("season-sprig absolute w-28 overflow-visible", className)}
    >
      <path
        className="fill-none stroke-(--s-twig)"
        strokeWidth="2.6"
        strokeLinecap="round"
        d="M107 40C107 24 102 16 90 13 68 8 44 18 18 12M70 12C62 6 58 4 52 3M42 14 34 20"
      />
      <Leaf x={86} y={13} angle={-18} scale={0.8} />
      <Leaf x={30} y={14} angle={200} scale={0.7} />
      <Leaf x={107} y={34} angle={150} scale={0.6} />
      <Blossom x={100} y={15} scale={1.05} />
      <Blossom x={72} y={11} scale={0.85} />
      <Blossom x={51} y={3} scale={0.62} />
      <Blossom x={44} y={15} scale={0.75} />
      <Blossom x={16} y={12} scale={0.6} />
    </svg>
  );
}

/** Uchayotgan qaldirg'och. */
function Swallow({ className }: { className?: string }) {
  return (
    <svg {...hidden} viewBox="0 0 64 36" className={cn("overflow-visible", className)}>
      <path
        className="fill-(--s-bird)"
        d="M3 17C8 11 15 11 21 14 25 7 33 1 47 0 41 5 38 10 37 15 45 17 53 18 63 15 57 21 51 23 47 23 52 25 55 28 58 34 49 31 41 27 33 25 30 30 24 34 14 35 19 31 21 27 21 23 14 24 9 21 3 17z"
      />
      <path className="fill-(--s-bird-belly)" d="M11 20C18 18 26 19 34 23 26 26 17 24 11 20z" />
      <path className="fill-(--s-bird-throat)" d="M3 17C7 14 11 14 14 17 12 20 9 20 3 17z" />
      <circle cx="12" cy="14.5" r="1" className="fill-(--s-bird-belly)" />
    </svg>
  );
}

function Card({ className }: DecorProps) {
  return (
    <Frame className={className}>
      <Branch className="-top-3.5 -right-1.5" />
      <Shed season="spring" />
    </Frame>
  );
}

/** O'ng tepada til va yil belgilari bor: kichik novda chap burchakda. */
function Cover({ className }: DecorProps) {
  return (
    <Frame className={className}>
      <span className="absolute -top-3 -left-2 h-8 w-20 -scale-x-100">
        <Branch className="inset-0 w-20" />
      </span>
      <Shed season="spring" />
    </Frame>
  );
}

function Navbar({ className }: DecorProps) {
  return (
    <Frame className={className}>
      <Branch className="-top-3 -right-1.5" />
      <Swallow className="season-glide absolute top-full right-[14%] -mt-2 w-12 sm:w-14" />
      <Shed season="spring" />
    </Frame>
  );
}

/** Kitob o'rtasidan nihol o'sib, gul ochgan. */
function LogoSprout({ className }: DecorProps) {
  return (
    <LogoArt className={className}>
      <path
        className="fill-none stroke-(--s-leaf)"
        strokeWidth="16"
        strokeLinecap="round"
        d="M335 392C335 340 332 310 338 262"
      />
      <Leaf x={335} y={344} angle={-14} scale={4.6} />
      <Leaf x={333} y={326} angle={222} scale={4.2} />
      <Blossom x={339} y={236} scale={5.6} />
    </LogoArt>
  );
}

function Tulip({ x, y, scale, tone }: { x: number; y: number; scale: number; tone: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path
        className="fill-none stroke-(--s-leaf)"
        strokeWidth="2.6"
        strokeLinecap="round"
        d="M0 4V-30"
      />
      <path
        className="fill-(--s-leaf)"
        d="M0 4C-13-3-15-14-13-24-6-17-1-9 0 4zM0 4C11-1 14-10 13-19 6-14 1-7 0 4z"
      />
      <path
        style={{ fill: `var(--s-tulip-${tone})` }}
        d="M-9-48-4-42 0-51 4-42 9-48C12-36 8-28 0-28S-12-36-9-48z"
      />
    </g>
  );
}

const TUFTS = Array.from({ length: 72 }, (_, index) => {
  const x = 10 + index * 20;
  const y = groundY(x);
  const h = 9 + ((index * 5) % 7);
  return `M${x - 7} ${y + 5}L${x - 8} ${y - h * 0.6}L${x - 3} ${y + 1}L${x} ${y - h}L${x + 3} ${y + 1}L${x + 8} ${y - h * 0.7}L${x + 7} ${y + 5}z`;
}).join("");

const TULIPS = Array.from({ length: 34 }, (_, index) => {
  const x = 24 + index * 42 + ((index * 17) % 23);
  return { x, y: groundY(x) + 2, scale: 0.62 + ((index * 7) % 5) * 0.07, tone: (index % 3) + 1 };
});

/** Navro'z: o'choqdagi sumalak qozoni, asosi `(x, y)` da. */
function Cauldron({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(1.12)`} data-testid="season-cauldron">
      <path
        className="season-steam fill-none stroke-(--s-steam)"
        strokeWidth="3.4"
        strokeLinecap="round"
        d="M-18-72C-25-81-11-86-18-96M2-74C-5-84 9-90 2-102M21-72C14-81 28-86 21-95"
      />
      <path
        className="fill-none stroke-(--s-twig)"
        strokeWidth="4"
        strokeLinecap="round"
        d="M8-58 40-96"
      />
      <path className="fill-(--s-pot)" d="M-46-58H46C47-28 30-10 0-10S-47-28-46-58z" />
      <path
        className="fill-none stroke-(--s-pot)"
        strokeWidth="4"
        d="M-45-48C-58-50-58-36-43-38M45-48C58-50 58-36 43-38"
      />
      <ellipse cy="-59" rx="49" ry="9" className="fill-(--s-pot-rim)" />
      <ellipse cy="-59" rx="42" ry="6" className="fill-(--s-sumalak)" />
      <path
        className="fill-(--s-flame)"
        d="M-28 2C-34-10-22-12-22-24-12-16-13-8-9-13-9-22-2-24 0-32 9-22 6-15 11-11 13-19 20-18 21-24 32-12 32-4 26 2z"
      />
      <path className="fill-(--s-pollen)" d="M-12 2C-15-7-6-8-3-16 5-10 3-6 8-8 13-3 11 1 9 2z" />
      <path className="fill-(--s-twig)" d="M-40-1 38 6 37 12-41 5zM-38 5 40-3 41 3-37 11z" />
    </g>
  );
}

const CENTER = 720;

function Footer({ holiday, className }: DecorProps) {
  const navruz = holiday === "navruz";
  return (
    <SeasonArt season="spring" low groundClassName="fill-footer-bg" className={className}>
      <path className="fill-(--s-leaf-soft)" d={TUFTS} />
      {TULIPS.filter(({ x }) => !navruz || Math.abs(x - CENTER) > 66).map((tulip) => (
        <Tulip key={tulip.x} {...tulip} />
      ))}
      {navruz && <Cauldron x={CENTER} y={groundY(CENTER) - 6} />}
    </SeasonArt>
  );
}

function Empty({ className }: DecorProps) {
  return (
    <EmptyArt className={className}>
      <TREES.spring x={42} y={62} scale={0.4} />
      <Tulip x={156} y={62} scale={0.7} tone={2} />
      <Tulip x={174} y={62} scale={0.95} tone={1} />
      <Tulip x={193} y={63} scale={0.75} tone={3} />
      <path className="fill-(--s-leaf-soft)" d={SMALL_DRIFT_PATH} />
    </EmptyArt>
  );
}

function SpinBlossom({ className }: DecorProps) {
  return (
    <SpinArt className={className}>
      <Blossom x={0} y={0} scale={1.12} />
    </SpinArt>
  );
}

function NotFound({ className }: DecorProps) {
  return (
    <NotFoundArt className={className}>
      <TREES.spring x={72} y={150} scale={0.86} />
      <Tulip x={366} y={148} scale={1.1} tone={1} />
      <Tulip x={396} y={146} scale={1.5} tone={2} />
      <Tulip x={428} y={146} scale={1.25} tone={3} />
      <path className="fill-(--s-leaf-soft)" d={DRIFT_PATH} />
    </NotFoundArt>
  );
}

export const SPRING_DECOR = {
  card: Card,
  cover: Cover,
  navbar: Navbar,
  logo: LogoSprout,
  footer: Footer,
  empty: Empty,
  loading: SpinBlossom,
  notFound: NotFound,
} satisfies Record<DecorKind, unknown>;
