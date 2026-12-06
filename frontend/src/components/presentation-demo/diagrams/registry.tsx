import type { ReactNode } from "react";

/*
 * `image-text` slaydining rasm o'rni uchun kodda chizilgan diagrammalar (stock/tashqi rasm yo'q).
 * Hammasi 760×780 maydonga, faqat `var(--pd-*)` ranglari bilan. Yozuvlar — JSON'dagi `labels`.
 */

type Labels = Record<string, string>;
type Diagram = (labels: Labels) => ReactNode;

const W = 760;
const H = 780;
const TEXT = "fill-(--pd-ink) text-[30px] font-bold";

/** y = x² grafigi: darslikdagi jadval nuqtalari (−3…3) va uchi (0; 0). */
function ParabolaTable() {
  const unit = 52;
  const ox = W / 2;
  const oy = 680;
  const toX = (x: number) => ox + x * unit * 1.9;
  const toY = (y: number) => oy - y * unit * 0.66;
  const points = [-3, -2, -1, 0, 1, 2, 3];
  const curve = Array.from({ length: 61 }, (_, i) => {
    const x = -3.2 + (6.4 * i) / 60;
    return `${i === 0 ? "M" : "L"}${toX(x).toFixed(1)} ${toY(x * x).toFixed(1)}`;
  }).join("");
  return (
    <>
      <path
        d={`M40 ${oy}H${W - 40}M${ox} ${H - 40}V40`}
        className="fill-none stroke-(--pd-muted)"
        strokeWidth={4}
      />
      <path
        d={curve}
        className="fill-none stroke-(--pd-accent)"
        strokeWidth={9}
        strokeLinecap="round"
      />
      {points.map((x) => (
        <g key={x}>
          <circle
            cx={toX(x)}
            cy={toY(x * x)}
            r={x === 0 ? 16 : 12}
            className={x === 0 ? "fill-(--pd-pop) stroke-(--pd-ink)" : "fill-(--pd-accent)"}
            strokeWidth={4}
          />
          <text
            x={toX(x)}
            y={oy + 44}
            textAnchor="middle"
            className="fill-(--pd-muted) text-[26px] font-bold"
          >
            {x < 0 ? `−${-x}` : x}
          </text>
          {x > 0 ? (
            <text
              x={toX(x) + 18}
              y={toY(x * x) + 8}
              className="fill-(--pd-ink) text-[26px] font-bold"
            >
              {x * x}
            </text>
          ) : null}
        </g>
      ))}
      <text x={W - 56} y={oy - 16} className="fill-(--pd-muted) text-[30px] italic">
        x
      </text>
      <text x={ox + 16} y={64} className="fill-(--pd-muted) text-[30px] italic">
        y
      </text>
    </>
  );
}

/** Hujayra faqat hujayradan: bitta hujayra → bo'linish → ikki hujayra. */
function CellFromCell() {
  const cell = (cx: number, cy: number, r: number, key: string) => (
    <g key={key}>
      <circle
        cx={cx}
        cy={cy}
        r={r}
        className="fill-(--pd-accent-soft) stroke-(--pd-accent)"
        strokeWidth={8}
      />
      <circle cx={cx + r * 0.15} cy={cy - r * 0.1} r={r * 0.35} className="fill-(--pd-accent)" />
    </g>
  );
  return (
    <>
      {cell(380, 170, 120, "a")}
      <path
        d="M380 310V370M360 352l20 22 20-22"
        className="fill-none stroke-(--pd-ink)"
        strokeWidth={8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M210 490a130 100 0 1 0 170 0a130 100 0 1 0 170 0a130 100 0 1 0 -170 0a130 100 0 1 0 -170 0Z"
        className="fill-(--pd-accent-soft) stroke-(--pd-accent)"
        strokeWidth={8}
      />
      <circle cx={300} cy={490} r={34} className="fill-(--pd-accent)" />
      <circle cx={470} cy={490} r={34} className="fill-(--pd-accent)" />
      <path
        d="M380 600V650M360 632l20 22 20-22"
        className="fill-none stroke-(--pd-ink)"
        strokeWidth={8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {cell(250, 700, 64, "b")}
      {cell(510, 700, 64, "c")}
    </>
  );
}

/** Plastidalarning uch turi. */
function Plastids(labels: Labels) {
  const rows = [
    { key: "leuco", fill: "fill-(--pd-surface)", y: 150 },
    { key: "chloro", fill: "fill-(--pd-good)", y: 390 },
    { key: "chromo", fill: "fill-(--pd-pop)", y: 630 },
  ];
  return (
    <>
      {rows.map((row) => (
        <g key={row.key}>
          <ellipse
            cx={200}
            cy={row.y}
            rx={130}
            ry={70}
            className={`${row.fill} stroke-(--pd-ink)`}
            strokeWidth={6}
          />
          {row.key === "chloro" ? (
            <path
              d="M130 360v60M175 352v76M220 352v76M265 360v60"
              className="fill-none stroke-(--pd-surface)"
              strokeWidth={10}
              strokeLinecap="round"
            />
          ) : null}
          <text x={370} y={row.y + 11} className={TEXT}>
            {labels[row.key]}
          </text>
        </g>
      ))}
    </>
  );
}

/** Loy jangi (1365): ikki qanot va dushman qo'shini, chap qanotning hujumi — darslik matni asosida sxema. */
function LoyBattle(labels: Labels) {
  return (
    <>
      <rect
        x={60}
        y={90}
        width={640}
        height={110}
        rx={18}
        className="fill-(--pd-bad-soft) stroke-(--pd-bad)"
        strokeWidth={6}
      />
      <text x={380} y={158} textAnchor="middle" className={TEXT}>
        {labels.enemy}
      </text>
      <rect
        x={60}
        y={560}
        width={300}
        height={110}
        rx={18}
        className="fill-(--pd-accent-soft) stroke-(--pd-accent)"
        strokeWidth={6}
      />
      <text x={210} y={605} textAnchor="middle" className={TEXT}>
        {labels.leftWing}
      </text>
      <text x={210} y={645} textAnchor="middle" className="fill-(--pd-muted) text-[26px] font-bold">
        {labels.temur}
      </text>
      <rect
        x={400}
        y={560}
        width={300}
        height={110}
        rx={18}
        className="fill-(--pd-surface-2) stroke-(--pd-muted)"
        strokeWidth={6}
      />
      <text x={550} y={605} textAnchor="middle" className={TEXT}>
        {labels.rightWing}
      </text>
      <text x={550} y={645} textAnchor="middle" className="fill-(--pd-muted) text-[26px] font-bold">
        {labels.husayn}
      </text>
      {/* Chap qanot oldinga, o'ng qanot ortga. */}
      <path
        d="M210 540V250M180 282l30-34 30 34"
        className="fill-none stroke-(--pd-accent)"
        strokeWidth={14}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M550 690V740M520 712l30 34 30-34"
        className="fill-none stroke-(--pd-muted)"
        strokeWidth={12}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Yomg'ir (jala) — loy maydon. */}
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <path
          key={i}
          d={`M${430 + i * 45} 270l-22 60`}
          className="fill-none stroke-(--pd-muted)"
          strokeWidth={6}
          strokeLinecap="round"
        />
      ))}
      <rect
        x={60}
        y={420}
        width={640}
        height={50}
        rx={14}
        className="fill-(--pd-highlight) opacity-35"
      />
      <text x={380} y={455} textAnchor="middle" className="fill-(--pd-ink) text-[26px] font-bold">
        {labels.mud}
      </text>
    </>
  );
}

/** Materiklarning siljishi: Pangeya → Lavraziya va Gondvana (sxema, xarita emas). */
function Pangaea(labels: Labels) {
  return (
    <>
      <path
        d="M200 70C320 40 520 50 590 110C640 160 600 230 520 240C440 250 330 260 250 230C170 200 120 110 200 70Z"
        className="fill-(--pd-good-soft) stroke-(--pd-good)"
        strokeWidth={6}
      />
      <text x={380} y={165} textAnchor="middle" className={TEXT}>
        {labels.pangaea}
      </text>
      <path
        d="M380 270V320M360 302l20 22 20-22"
        className="fill-none stroke-(--pd-ink)"
        strokeWidth={8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M120 360C220 330 330 340 350 380C370 420 320 450 240 450C160 450 80 400 120 360Z"
        className="fill-(--pd-good-soft) stroke-(--pd-good)"
        strokeWidth={6}
      />
      <text x={235} y={405} textAnchor="middle" className={TEXT}>
        {labels.laurasia}
      </text>
      <path
        d="M430 400C510 370 640 380 660 430C680 480 620 520 540 520C460 520 380 450 430 400Z"
        className="fill-(--pd-good-soft) stroke-(--pd-good)"
        strokeWidth={6}
      />
      <text x={545} y={462} textAnchor="middle" className={TEXT}>
        {labels.gondwana}
      </text>
      <path
        d="M380 540V590M360 572l20 22 20-22"
        className="fill-none stroke-(--pd-ink)"
        strokeWidth={8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {[
        [130, 650, 70],
        [250, 700, 55],
        [370, 650, 60],
        [480, 715, 50],
        [590, 655, 58],
        [680, 725, 40],
      ].map(([cx, cy, r]) => (
        <ellipse
          key={`${cx}`}
          cx={cx}
          cy={cy}
          rx={r}
          ry={r * 0.65}
          className="fill-(--pd-good-soft) stroke-(--pd-good)"
          strokeWidth={5}
        />
      ))}
      <text x={380} y={768} textAnchor="middle" className="fill-(--pd-muted) text-[26px] font-bold">
        {labels.continents}
      </text>
    </>
  );
}

const DIAGRAMS: Record<string, Diagram> = {
  "parabola-table": () => <ParabolaTable />,
  "cell-from-cell": () => <CellFromCell />,
  plastids: Plastids,
  "loy-battle": LoyBattle,
  pangaea: Pangaea,
};

/** Diagramma bor bo'lsa — SVG, yo'q bo'lsa `null` (layout placeholder ko'rsatadi). */
export function renderDiagram(id: string | undefined, labels: Labels = {}, alt: string): ReactNode {
  if (!id || !Object.hasOwn(DIAGRAMS, id)) return null;
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="block size-full"
      role="img"
      aria-label={alt}
      data-diagram={id}
    >
      {DIAGRAMS[id](labels)}
    </svg>
  );
}
