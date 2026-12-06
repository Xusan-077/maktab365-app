"use client";

import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { useReducedMotion } from "framer-motion";
import { STAGE_HEIGHT, STAGE_WIDTH } from "@/lib/presentation-demo/background";
import {
  COLLAGES,
  collageKind,
  newsLines,
  PAPER_SEED,
  PIECE_DEPTH,
  tornPolygon,
  type PaperId,
  type PieceBox,
  type PieceId,
} from "@/lib/presentation-demo/collage";
import { HISTORY_COLLAGE as C } from "@/lib/presentation-demo/theme";

/*
 * Qog'oz teksturalari — inline SVG filtrlar (feTurbulence / feDiffuseLighting), rasm fayli yo'q.
 * Namuna: docs/reference/Tarix_kollaj_shablon.html.
 */
const svg = (body: string, size: number) =>
  `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}'>${body}</svg>")`;

const KRAFT_TEXTURE = [
  svg(
    "<filter id='f'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' seed='4'/><feColorMatrix values='0 0 0 0 .25  0 0 0 0 .15  0 0 0 0 .05  0 0 0 .55 0'/></filter><rect width='100%' height='100%' filter='url(%23f)'/>",
    500,
  ),
  svg(
    "<filter id='g'><feTurbulence type='fractalNoise' baseFrequency='.012 .03' numOctaves='3' seed='9'/><feColorMatrix values='0 0 0 0 .35  0 0 0 0 .22  0 0 0 0 .1  0 0 0 .45 0'/></filter><rect width='100%' height='100%' filter='url(%23g)'/>",
    700,
  ),
].join(",");
const BLACK_TEXTURE = svg(
  "<filter id='c'><feTurbulence type='fractalNoise' baseFrequency='.018' numOctaves='4' seed='2' result='n'/><feDiffuseLighting in='n' surfaceScale='7' lighting-color='%23ffffff'><feDistantLight azimuth='50' elevation='55'/></feDiffuseLighting><feComponentTransfer><feFuncR type='linear' slope='.14'/><feFuncG type='linear' slope='.14'/><feFuncB type='linear' slope='.14'/></feComponentTransfer></filter><rect width='100%' height='100%' filter='url(%23c)'/>",
  800,
);
const WHITE_TEXTURE = svg(
  "<filter id='w'><feTurbulence type='fractalNoise' baseFrequency='.7' numOctaves='2' seed='7'/><feColorMatrix values='0 0 0 0 .4  0 0 0 0 .35  0 0 0 0 .3  0 0 0 .18 0'/></filter><rect width='100%' height='100%' filter='url(%23w)'/>",
  500,
);

const PAPER_FILL: Record<PaperId, CSSProperties> = {
  kraft: { backgroundColor: C.kraft, backgroundImage: KRAFT_TEXTURE },
  black: { backgroundColor: C.black, backgroundImage: BLACK_TEXTURE },
  sheet: { backgroundColor: C.white, backgroundImage: WHITE_TEXTURE },
  news: { backgroundColor: C.news },
};

/** Skotch: zigzag uchlar (namunadagi poligon). */
const TAPE_CLIP =
  "polygon(0 0,3% 12%,0 25%,3% 38%,0 50%,3% 62%,0 75%,3% 88%,0 100%,100% 100%,97% 88%,100% 75%,97% 62%,100% 50%,97% 38%,100% 25%,97% 12%,100% 0)";

const SHADOW = "drop-shadow(0 6px 10px rgba(0, 0, 0, 0.28))";

/** Slayd almashganda — prujinaga o'xshash egri bilan ko'chish; parallaks — tez va yumshoq. */
const MOVE = "0.9s cubic-bezier(0.22, 1.25, 0.36, 1)";
const MOVE_TRANSITION = `left ${MOVE}, top ${MOVE}, width ${MOVE}, height ${MOVE}, rotate 0.5s ease-out, scale 0.3s ease-out, translate 0.25s ease-out`;

const NEWS_LINES = newsLines(PAPER_SEED.news);

function boxStyle(box: PieceBox, id: PieceId, animate: boolean): CSSProperties {
  const depth = PIECE_DEPTH[id];
  return {
    position: "absolute",
    left: box.left,
    top: box.top,
    width: box.width,
    height: box.height,
    rotate: `var(--hover-rotate, ${box.rotate}deg)`,
    translate: `calc(var(--px, 0) * ${-depth}px) calc(var(--py, 0) * ${-depth}px)`,
    transition: animate ? MOVE_TRANSITION : "none",
  };
}

function Paper({
  id,
  box,
  animate,
  children,
}: {
  id: PaperId;
  box: PieceBox;
  animate: boolean;
  children?: ReactNode;
}) {
  const clip = tornPolygon(box.width, box.height, PAPER_SEED[id]);
  return (
    <div style={{ ...boxStyle(box, id, animate), filter: SHADOW }} data-piece={id}>
      <div
        className="absolute inset-0 overflow-hidden"
        style={{
          ...PAPER_FILL[id],
          clipPath: clip,
          transition: animate ? `clip-path ${MOVE}` : "none",
        }}
      >
        {children}
      </div>
    </div>
  );
}

/** Polaroid surati yo'q bo'lsa — namunadagi oddiy chizma (me'moriy silueta). */
function PhotoSketch() {
  return (
    <svg viewBox="0 0 400 520" preserveAspectRatio="xMidYMid slice" className="block size-full">
      <rect width="400" height="520" fill="#c9c3b8" />
      <rect y="330" width="400" height="190" fill="#8a8377" />
      <rect x="30" y="170" width="90" height="200" fill="#6b655b" />
      <path d="M30 170 Q75 110 120 170Z" fill="#5a544b" />
      <rect x="280" y="170" width="90" height="200" fill="#6b655b" />
      <path d="M280 170 Q325 110 370 170Z" fill="#5a544b" />
      <rect x="130" y="230" width="140" height="140" fill="#756f64" />
      <path d="M130 230 Q200 130 270 230Z" fill="#4d483f" />
      <path d="M165 370 V290 Q200 250 235 290 V370Z" fill="#2f2b26" />
      <rect x="14" y="90" width="14" height="280" fill="#5a544b" />
      <rect x="372" y="90" width="14" height="280" fill="#5a544b" />
      <circle cx="200" cy="110" r="46" fill="#a8a296" opacity=".55" />
      <rect y="400" width="400" height="120" fill="#4f4a41" opacity=".6" />
    </svg>
  );
}

/**
 * Tarix temasining kollaj foni: qog'oz bo'laklari, skotch va polaroid. Slayd turi (`collageKind`) bo'yicha
 * joylashadi va almashganda silliq ko'chadi. Sichqoncha bilan qatlamlar turli chuqurlikda (6–28 px)
 * siljiydi; polaroid ustiga kelinsa tekislanadi. `still` (katalog kartasi), touch qurilma va
 * `prefers-reduced-motion` da — statik, tinglovchilarsiz. Kontent fon ustida turadi va qimirlamaydi.
 */
export function CollageBg({
  layout,
  photo,
  still = false,
}: {
  layout: string;
  photo?: { src: string; caption?: string };
  still?: boolean;
}) {
  const kind = collageKind(layout);
  const boxes = COLLAGES[kind];
  const rootRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const polaroidRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef(boxes.polaroid);
  const reduced = useReducedMotion();
  const interactive = !still && !reduced;

  useEffect(() => {
    boxRef.current = boxes.polaroid;
  }, [boxes]);

  // Kollaj doim 1920×1080 sahnada chiziladi va konteynerga sig'diriladi (ko'rgichda masshtab 1,
  // katalog kartasida kichik).
  useLayoutEffect(() => {
    const root = rootRef.current;
    const scene = sceneRef.current;
    if (!root || !scene) return;
    const fit = () => {
      scene.style.transform = `scale(${root.clientWidth / STAGE_WIDTH})`;
      scene.style.visibility = "visible";
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!interactive || !root || window.matchMedia("(pointer: coarse)").matches) return;
    let frame = 0;
    let last: MouseEvent | null = null;
    const apply = () => {
      frame = 0;
      if (!last) return;
      const { clientX, clientY } = last;
      root.style.setProperty("--px", ((clientX / window.innerWidth - 0.5) * 2).toFixed(3));
      root.style.setProperty("--py", ((clientY / window.innerHeight - 0.5) * 2).toFixed(3));
      // Polaroid ustidami: sahna koordinatasiga o'tkazib, uning qutisi bilan solishtiramiz (kontent
      // qatlami fon ustida turgani uchun oddiy :hover ishlamaydi).
      const polaroid = polaroidRef.current;
      if (!polaroid) return;
      const rect = (sceneRef.current ?? root).getBoundingClientRect();
      const scale = rect.width / STAGE_WIDTH || 1;
      const x = (clientX - rect.left) / scale;
      const y = (clientY - rect.top) / scale;
      const box = boxRef.current;
      const inside =
        x >= box.left && x <= box.left + box.width && y >= box.top && y <= box.top + box.height;
      polaroid.style.setProperty("--hover-rotate", inside ? "0deg" : null);
      polaroid.style.scale = inside ? "1.03" : "";
    };
    const onMove = (event: MouseEvent) => {
      last = event;
      if (!frame) frame = requestAnimationFrame(apply);
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => {
      window.removeEventListener("mousemove", onMove);
      cancelAnimationFrame(frame);
    };
  }, [interactive]);

  return (
    <div
      ref={rootRef}
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden [print-color-adjust:exact]"
      style={{ backgroundColor: C.paper }}
      data-collage={kind}
      data-testid="collage-bg"
    >
      <div
        ref={sceneRef}
        className="absolute top-0 left-0 origin-top-left"
        // Katalog kartasida (still) o'lchanmaguncha yashirin — aks holda bir lahza 1920 px chiqadi.
        style={{
          width: STAGE_WIDTH,
          height: STAGE_HEIGHT,
          visibility: still ? "hidden" : undefined,
        }}
      >
        <Paper id="black" box={boxes.black} animate={interactive} />
        <Paper id="kraft" box={boxes.kraft} animate={interactive} />
        <Paper id="news" box={boxes.news} animate={interactive}>
          {/* Gazeta sarlavhasi — matn emas, qalin «bosma» chiziqlar (bezak). */}
          <div className="absolute top-[30px] left-[26px] flex w-[70%] flex-col gap-[10px] opacity-55">
            <span className="h-[22px] w-full" style={{ backgroundColor: "#3d372f" }} />
            <span className="h-[22px] w-[62%]" style={{ backgroundColor: "#3d372f" }} />
          </div>
          {NEWS_LINES.map((line, index) => (
            <div
              key={index}
              className="absolute left-[26px] h-[6px] opacity-35"
              style={{ top: line.top, width: `${line.width}%`, backgroundColor: "#6d665b" }}
            />
          ))}
        </Paper>
        <Paper id="sheet" box={boxes.sheet} animate={interactive} />
        <div
          ref={polaroidRef}
          className="flex flex-col border border-black/10 px-[22px] pt-[22px]"
          style={{
            ...boxStyle(boxes.polaroid, "polaroid", interactive),
            backgroundColor: C.polaroid,
            filter: SHADOW,
          }}
          data-piece="polaroid"
        >
          <div
            className="min-h-0 flex-1 overflow-hidden"
            style={{ filter: "grayscale(1) contrast(1.1) sepia(0.18)" }}
          >
            {photo ? (
              // Fon bezagi: sahna ichida qat'iy o'lcham, next/image optimizatsiyasi shart emas.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo.src} alt="" className="block size-full object-cover" />
            ) : (
              <PhotoSketch />
            )}
          </div>
          <p
            className="flex h-[86px] shrink-0 items-center justify-center truncate text-center text-[28px] italic"
            style={{ fontFamily: "var(--font-david-libre), Georgia, serif", color: "#4a443c" }}
          >
            {kind === "content" ? null : photo?.caption}
          </p>
        </div>
        {(["tapeA", "tapeB"] as const).map((id) => (
          <div
            key={id}
            style={{
              ...boxStyle(boxes[id], id, interactive),
              backgroundColor: C.tape,
              opacity: 0.86,
              clipPath: TAPE_CLIP,
              boxShadow: "inset 0 0 0 1px rgba(120, 90, 40, 0.15)",
            }}
            data-piece={id}
          />
        ))}
      </div>
    </div>
  );
}
