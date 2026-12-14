/**
 * Nishon atrofidagi bezak qatlamlari (SVG). Harakat `rank.css` da: faqat `transform`/`opacity`,
 * filtr va blur yo'q. `data-layer` qo'yilmaydi — ular unvon qatlamlari emas.
 */

const CENTER = { x: 100, y: 96 };

const RAY = "M100 96 92 -10H108Z";

/** Orqadagi sekin aylanadigan nurlar. */
export function Rays({ count }: { count: number }) {
  return (
    <g className="rank-rays" fill="var(--r2)" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <path key={i} d={RAY} transform={`rotate(${(360 / count) * i} ${CENTER.x} ${CENTER.y})`} />
      ))}
    </g>
  );
}

const STAR = "M0-11C1.5-3 3-1.5 11 0 3 1.5 1.5 3 0 11-1.5 3-3 1.5-11 0-3-1.5-1.5-3 0-11Z";

const SPOTS = [
  [38, 44],
  [166, 66],
  [56, 146],
  [150, 158],
  [160, 18],
  [26, 100],
];

/** Navbat bilan chaqnaydigan yulduzchalar. */
export function Twinkles({ count }: { count: number }) {
  return (
    <g fill="var(--r1)" stroke="var(--r3)" strokeWidth="1" aria-hidden>
      {SPOTS.slice(0, count).map(([x, y], i) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <path className="rank-twinkle" d={STAR} style={{ animationDelay: `${i * 0.55}s` }} />
        </g>
      ))}
    </g>
  );
}

/** Nishon atrofida aylanuvchi uchqunlar (yuqori unvonlar). */
export function Orbit() {
  return (
    <g className="rank-orbit" fill="var(--r1)" stroke="var(--r4)" strokeWidth="1.5" aria-hidden>
      <circle cx="100" cy="-6" r="6" />
      <circle cx="190" cy="140" r="4" />
      <circle cx="14" cy="144" r="5" />
    </g>
  );
}

const SPARKS = [0, 45, 90, 135, 180, 225, 270, 315];

/** Yig'ilish tugagach: chaqnash, kengayuvchi halqa va otilib chiqadigan uchqunlar. */
export function Burst({ delay, shield }: { delay: number; shield: string }) {
  const style = { animationDelay: `${delay}s` };
  return (
    <g aria-hidden>
      <path className="rank-flash" d={shield} fill="white" style={style} />
      <circle
        className="rank-shock"
        cx={CENTER.x}
        cy={CENTER.y}
        r="66"
        fill="none"
        stroke="var(--r2)"
        strokeWidth="5"
        style={style}
      />
      {SPARKS.map((angle) => (
        <g key={angle} transform={`rotate(${angle} ${CENTER.x} ${CENTER.y})`}>
          <path className="rank-spark" d="M96 26 100 6 104 26Z" fill="var(--r2)" style={style} />
        </g>
      ))}
    </g>
  );
}
