"use client";

import { useId, useRef, type ReactNode } from "react";
import { useInView, useReducedMotion } from "framer-motion";
import { useTranslations } from "next-intl";
import { m } from "@/components/ui/motion";
import { RANK_TIERS, ROMAN, type RankDivision, type RankTier } from "@/lib/ranks/ranks";
import { Burst, Orbit, Rays, Twinkles } from "./RankEffects";
import "./rank.css";

const T1 = "var(--r1)";
const T2 = "var(--r2)";
const T3 = "var(--r3)";
const T4 = "var(--r4)";

/** Chap tomon shakli + uning ko'zgusi. */
function Mirrored({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <g transform="matrix(-1 0 0 1 200 0)">{children}</g>
    </>
  );
}

const SHIELD = "M100 38 148 54 143 116 100 164 57 116 52 54Z";

function Shield({ metal }: { metal: string }) {
  return (
    <>
      <path d={SHIELD} fill={metal} stroke={T4} strokeWidth="3" strokeLinejoin="round" />
      <path d="M100 50V150L66 112 62 62Z" fill={T2} />
      <path d="M100 50 138 62 134 112 100 150Z" fill={T3} />
      <path d="M62 62 100 50 100 76Z" fill={T1} opacity="0.55" />
    </>
  );
}

function Book() {
  return (
    <g stroke={T4} strokeWidth="2.5" strokeLinejoin="round">
      <path d="M100 84C90 76 78 76 72 79V116C80 113 91 114 100 122Z" fill={T1} />
      <path d="M100 84C110 76 122 76 128 79V116C120 113 109 114 100 122Z" fill={T1} />
      <path d="M78 90 93 93M78 99 93 102M122 90 107 93M122 99 107 102" fill="none" />
    </g>
  );
}

const DoubleBorder = () => (
  <path
    d="M100 30 156 49 150 119 100 174 50 119 44 49Z"
    fill="none"
    stroke={T2}
    strokeWidth="5"
    strokeLinejoin="round"
  />
);

function Laurel() {
  const leaves = [
    [50, 150, -60],
    [38, 134, -40],
    [31, 116, -20],
    [29, 97, -5],
    [31, 78, 12],
  ];
  return (
    <Mirrored>
      <path d="M80 176C46 162 26 126 33 72" fill="none" stroke={T4} strokeWidth="3" />
      {leaves.map(([x, y, angle]) => (
        <g key={y} transform={`translate(${x} ${y}) rotate(${angle})`}>
          <path d="M0 0C-12-4-14-18-6-24 2-18 4-8 0 0Z" fill={T2} stroke={T4} />
          <path d="M0 0C8-6 18-6 22 0 16 7 6 8 0 0Z" fill={T3} stroke={T4} />
        </g>
      ))}
    </Mirrored>
  );
}

function SmallWings({ metal }: { metal: string }) {
  return (
    <Mirrored>
      <g className="rank-wing">
        <path d="M58 66 12 44 24 72 14 78 34 92 28 100 58 104Z" fill={metal} stroke={T4} />
        <path d="M58 76 24 72 34 92 58 90Z" fill={T3} />
      </g>
    </Mirrored>
  );
}

function LayeredWings({ metal }: { metal: string }) {
  return (
    <Mirrored>
      <g className="rank-wing" stroke={T4} strokeLinejoin="round">
        <path d="M58 58 2 20 12 54 0 58 16 80 4 88 30 104 58 100Z" fill={metal} />
        <path d="M58 72 16 54 24 78 14 86 34 102 28 112 58 116Z" fill={T2} />
        <path d="M58 90 30 86 40 108 34 118 62 126Z" fill={T3} />
      </g>
    </Mirrored>
  );
}

function CrownWings({ metal }: { metal: string }) {
  return (
    <Mirrored>
      <g className="rank-wing" stroke={T4} strokeLinejoin="round">
        <path d="M62 46 14-8 18 24 4 20 14 46 0 46 20 68 58 70Z" fill={metal} />
        <path d="M60 52 24 22 30 46 20 46 36 64 58 66Z" fill={T3} />
      </g>
    </Mirrored>
  );
}

const Halo = ({ metal }: { metal: string }) => (
  <>
    <circle cx="100" cy="98" r="92" fill="none" stroke={metal} strokeWidth="5" />
    <circle cx="100" cy="98" r="83" fill="none" stroke={T1} strokeWidth="1.5" opacity="0.7" />
  </>
);

function Gem({ stone }: { stone: string }) {
  return (
    <g stroke={T4} strokeWidth="2.5" strokeLinejoin="round">
      <path d="M100 118 120 138 100 168 80 138Z" fill={stone} />
      <path d="M80 138H120L100 168Z" fill={T3} />
      <path d="M100 118 108 138H92Z" fill={T1} />
    </g>
  );
}

function RibbonCrystals({ stone }: { stone: string }) {
  return (
    <>
      <Mirrored>
        <path d="M52 156 24 162 34 172 26 186 62 178Z" fill={T3} stroke={T4} />
        <path d="M40 112 28 128 40 150 50 128Z" fill={stone} stroke={T4} />
      </Mirrored>
      <path d="M50 154Q100 178 150 154L144 180Q100 200 56 180Z" fill={T2} stroke={T4} />
    </>
  );
}

function CrystalShield({ stone }: { stone: string }) {
  return (
    <g stroke={T1} strokeWidth="1.2" strokeLinejoin="round">
      <path d={SHIELD} fill={stone} />
      <path d="M100 38 76 80 52 54Z" fill={T1} opacity="0.8" />
      <path d="M100 38 124 80 148 54Z" fill={T2} />
      <path d="M52 54 76 80 57 116Z" fill={T3} />
      <path d="M148 54 124 80 143 116Z" fill={T4} />
      <path d="M57 116 100 136 100 164Z" fill={T2} />
      <path d="M143 116 100 136 100 164Z" fill={T3} />
    </g>
  );
}

function Crown({ metal, stone }: { metal: string; stone: string }) {
  return (
    <g className="rank-crown" stroke={T4} strokeWidth="2.5" strokeLinejoin="round">
      <path d="M68 46 62 8 82 26 100 0 118 26 138 8 132 46Z" fill={metal} />
      <path d="M68 46H132V54H68Z" fill={T3} />
      <circle cx="100" cy="28" r="7" fill={stone} />
    </g>
  );
}

const Aura = () => (
  <Mirrored>
    <path
      d="M100 196C40 196 4 154 10 100 20 118 30 120 34 118 18 84 30 48 56 28 52 50 60 62 68 64 64 34 80 8 100-10Z"
      fill={T3}
      opacity="0.5"
    />
    <path
      d="M100 188C56 186 28 154 30 114 38 128 46 130 50 128 38 100 46 72 68 56 68 72 74 78 80 80 80 52 88 34 100 22Z"
      fill={T2}
      opacity="0.55"
    />
  </Mirrored>
);

const PIP_X: Record<RankDivision, number[]> = { 1: [100], 2: [90, 110], 3: [80, 100, 120] };

const Pips = ({
  division,
  pop,
  delay,
}: {
  division: RankDivision;
  pop: boolean;
  delay: number;
}) => (
  <>
    {PIP_X[division].map((x, i) => (
      <path
        key={x}
        className={pop ? "rank-pip" : undefined}
        style={pop ? { animationDelay: `${delay + i * 0.12}s` } : undefined}
        d={`M${x} 181 ${x + 8} 190 ${x} 199 ${x - 8} 190Z`}
        fill={T1}
        stroke={T4}
        strokeWidth="2"
      />
    ))}
  </>
);

/** Qatlam uchib keladigan joy (yig'ilish animatsiyasi). */
const FROM = [
  { y: 70 },
  { scale: 1.8 },
  { y: -70 },
  { x: -90 },
  { scale: 0 },
  { x: 90 },
  { y: 90 },
  { scale: 0.2 },
  { y: -110 },
  { scale: 2.2 },
  { scale: 0.4 },
];

const PARTICLES = [24, 48, 70, 96, 118, 142, 164, 182];

export interface RankBadgeProps {
  tier: RankTier;
  division: RankDivision;
  size: number;
  /** Yaltirash, pulsatsiya va zarrachalar (faqat ekranda turganda). */
  animated?: boolean;
  /** Qatlamlar uchib kelib yig'iladi (daraja oshganda). */
  assemble?: boolean;
  /** Hali olinmagan — soyada. */
  locked?: boolean;
}

/** Shundan kichik nishonlarda (ro'yxatlar) bezak effektlari yo'q — aniq ko'rinsin. */
const RICH_SIZE = 80;

const layerDelay = (from: number) => 0.15 + from * 0.11;

/** Unvon nishoni: har unvon oldingisiga bitta qatlam qo'shadi. */
export function RankBadge({
  tier,
  division,
  size,
  animated = false,
  assemble = false,
  locked = false,
}: RankBadgeProps) {
  const t = useTranslations("rank");
  const id = useId().replace(/:/g, "");
  const ref = useRef<SVGSVGElement>(null);
  const inView = useInView(ref);
  const reduced = useReducedMotion();
  const loop = animated && inView && !reduced;
  const enter = assemble && !reduced;
  const rank = RANK_TIERS.indexOf(tier);
  const big = size >= RICH_SIZE;
  const rich = loop && big;
  const gold = rank >= RANK_TIERS.indexOf("gold");
  const diamond = rank >= RANK_TIERS.indexOf("diamond");
  const metal = `url(#${id}m)`;
  const stone = `url(#${id}s)`;

  const layer = (from: number, node: ReactNode) =>
    rank >= from && (
      <m.g
        data-layer={from}
        initial={enter ? { opacity: 0, x: 0, y: 0, scale: 1, ...FROM[from] } : false}
        animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
        transition={{ delay: layerDelay(from), type: "spring", stiffness: 170, damping: 16 }}
      >
        {node}
      </m.g>
    );

  return (
    <svg
      ref={ref}
      viewBox="0 -12 200 212"
      width={size}
      height={size}
      className="rank-badge"
      data-tier={tier}
      data-locked={locked || undefined}
      data-live={loop || undefined}
      role="img"
      aria-label={`${t(`tier.${tier}`)} ${ROMAN[division - 1]}`}
    >
      <defs>
        <linearGradient id={`${id}m`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: T1 }} />
          <stop offset="0.45" style={{ stopColor: T2 }} />
          <stop offset="0.55" style={{ stopColor: T1 }} />
          <stop offset="1" style={{ stopColor: T3 }} />
        </linearGradient>
        <radialGradient id={`${id}s`} cx="0.4" cy="0.3" r="0.8">
          <stop offset="0" style={{ stopColor: T1 }} />
          <stop offset="0.55" style={{ stopColor: T2 }} />
          <stop offset="1" style={{ stopColor: T4 }} />
        </radialGradient>
        <clipPath id={`${id}c`}>
          <path d={SHIELD} />
        </clipPath>
      </defs>

      {rich && gold && <Rays count={diamond ? 16 : 10} />}

      <g className={big ? "rank-float" : undefined}>
        {layer(
          10,
          <m.g
            animate={loop ? { opacity: [0.7, 1, 0.7], scale: [0.97, 1.04, 0.97] } : undefined}
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
          >
            <Aura />
          </m.g>,
        )}
        {layer(9, <Halo metal={metal} />)}
        {layer(9, <CrownWings metal={metal} />)}
        {layer(5, <LayeredWings metal={metal} />)}
        {layer(3, <SmallWings metal={metal} />)}
        {layer(2, <Laurel />)}
        {layer(1, <DoubleBorder />)}
        {layer(0, <Shield metal={metal} />)}
        {layer(7, <CrystalShield stone={stone} />)}
        {layer(0, <Book />)}
        {layer(6, <RibbonCrystals stone={stone} />)}
        {layer(
          4,
          <m.g
            animate={loop ? { scale: [1, 1.09, 1] } : undefined}
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
          >
            <Gem stone={stone} />
          </m.g>,
        )}
        {layer(8, <Crown metal={metal} stone={stone} />)}
      </g>
      <Pips division={division} pop={enter} delay={layerDelay(rank) + 0.2} />

      {rich && diamond && <Orbit />}
      {rich && gold && <Twinkles count={diamond ? 6 : 4} />}
      {enter && big && <Burst delay={layerDelay(rank) + 0.35} shield={SHIELD} />}

      {loop && (
        <g clipPath={`url(#${id}c)`} aria-hidden>
          <m.path
            d="M0 30H22L-18 172H-40Z"
            fill="white"
            opacity="0.45"
            initial={{ x: 40 }}
            animate={{ x: 220 }}
            transition={{ duration: 0.9, repeat: Infinity, repeatDelay: 2.6, ease: "easeInOut" }}
          />
        </g>
      )}
      {loop &&
        tier === "legend" &&
        PARTICLES.map((x, i) => (
          <m.circle
            key={x}
            cx={x}
            cy={180}
            r={i % 2 ? 3 : 4.5}
            fill={T1}
            initial={{ opacity: 0, y: 0 }}
            animate={{ opacity: [0, 1, 0], y: -150 - (i % 3) * 20 }}
            transition={{ duration: 2.4, repeat: Infinity, delay: i * 0.3, ease: "easeOut" }}
          />
        ))}
    </svg>
  );
}
