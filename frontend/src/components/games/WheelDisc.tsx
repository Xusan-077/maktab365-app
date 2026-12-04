"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { useTranslations } from "next-intl";
import {
  angleDelta,
  FLICK_MIN_SPEED,
  flickTurns,
  pinPush,
  pointerAngle,
  rotationFromTransform,
  sectorAngle,
  sectorAt,
  sectorFill,
  stepPointer,
  WHEEL_SPIN_EASE,
  WHEEL_SPIN_SECONDS,
  wheelGradient,
} from "@/lib/games/wheel";
import { cn } from "@/lib/utils/cn";

/** Sektor raqami o'lchami charx eniga nisbatan (`cqw`): sektor ko'p bo'lsa — kichikroq. */
const labelSize = (count: number) =>
  count <= 8
    ? "text-[6cqw]"
    : count <= 12
      ? "text-[5cqw]"
      : count <= 16
        ? "text-[4cqw]"
        : "text-[3.2cqw]";

/** Shundan kam siljish — sudrash emas, bosish (charx aylanadi). */
const CLICK_MAX_DEG = 4;
/** Qo'yib yuborish tezligi shu oxirgi oraliqdagi harakatdan o'lchanadi. */
const VELOCITY_WINDOW_MS = 90;
/** "Tik" ovozlari orasida kamida (juda tez aylanishda ovoz shovqinga aylanmasin). */
const TICK_SOUND_GAP_MS = 45;

interface Drag {
  id: number;
  last: number;
  moved: number;
  samples: { at: number; delta: number }[];
}

/**
 * Charx: har sektor — hali o'ynalmagan bitta savol (yozuvi — savol raqami), `conic-gradient` keskin
 * chegarali. O'ynalgan savol charxdan tushib ketadi (`dropped` — tepada uzilib tushadigan bo'lak).
 * Interaktiv: markazdagi tugma, charxning o'zini bosish yoki sudrab turtish (qo'yib yuborish tezligi
 * aylanishlar sonini va yo'nalishini belgilaydi). Tepadagi strelkani chegaralardagi pinlar itaradi va
 * u prujina kabi qaytadi (`lib/games/wheel.ts` strelka fizikasi); "tik" — pin o'tganda.
 */
export function WheelDisc({
  labels,
  dropped,
  current,
  rotation,
  spinning,
  canSpin,
  onSpin,
  onRest,
  onTick,
}: {
  /** Sektor yozuvlari (savol raqamlari) tartibda. */
  labels: readonly number[];
  /** Hozirgina o'ynalgan sektor: tepada charxdan uzilib tushadi (`id` — animatsiya kaliti). */
  dropped?: { id: number; label: number; color: number; size: number } | null;
  /** Hozir o'ynalayotgan (tushgan) sektor — ajratib ko'rsatiladi. */
  current: number | null;
  rotation: number;
  spinning: boolean;
  canSpin: boolean;
  /** Aylantirish: `from` — sudrashdan keyingi burchak, `turns`/`direction` — turtki kuchi. */
  onSpin: (options?: { from?: number; turns?: number; direction?: 1 | -1 }) => void;
  /** Sekin sudrab qo'yilganda charx shu burchakda qoladi. */
  onRest: (rotation: number) => void;
  /** Strelka sektor chegarasiga urildi. */
  onTick: () => void;
}) {
  const t = useTranslations("games.play.wheel");
  const count = Math.max(1, labels.length);
  const size = sectorAngle(count);
  const sectors = Array.from({ length: count }, (_, index) => index);
  const discRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<HTMLSpanElement>(null);
  const drag = useRef<Drag | null>(null);
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);

  // Kadrlar sikli uchun eng so'nggi qiymatlar (sikl qayta ishga tushirilmaydi).
  const live = useRef({ rotation, offset, spinning, count, onTick });
  useEffect(() => {
    live.current = { rotation, offset, spinning, count, onTick };
  });

  /*
   * Strelka: har kadrda charx burchagi (aylanishda — CSS transform'dan, aks holda holatdan) va
   * pinlar fizikasi (`pinPush`/`stepPointer`). Transform to'g'ridan-to'g'ri yoziladi — React render
   * yo'q, CSS animatsiyasi qayta boshlanmaydi.
   */
  useEffect(() => {
    let frame = 0;
    let previous = performance.now();
    let lastAngle: number | null = null;
    let direction: 1 | -1 = 1;
    let pointer = { angle: 0, velocity: 0 };
    let lastSound = 0;
    const loop = (now: number) => {
      const { rotation: base, offset: drag, spinning: moving, count: sectors } = live.current;
      let angle = base + drag;
      if (moving && discRef.current) {
        angle = rotationFromTransform(getComputedStyle(discRef.current).transform) ?? angle;
      }
      let crossed: 0 | 1 | -1 = 0;
      let turning = false;
      if (lastAngle !== null) {
        const delta = angleDelta(lastAngle, angle);
        if (Math.abs(delta) > 0.01) {
          turning = true;
          direction = delta > 0 ? 1 : -1;
          if (sectorAt(lastAngle, sectors) !== sectorAt(angle, sectors)) {
            crossed = direction;
            if (now - lastSound >= TICK_SOUND_GAP_MS) {
              lastSound = now;
              live.current.onTick();
            }
          }
        }
      }
      lastAngle = angle;
      // Pin faqat charx harakatlanayotganda itaradi: to'xtagan charxda strelka tik turadi.
      const push = turning ? pinPush(angle, sectors, direction) : null;
      pointer = stepPointer(pointer, push, (now - previous) / 1000, push === null ? crossed : 0);
      previous = now;
      if (pointerRef.current) pointerRef.current.style.transform = `rotate(${pointer.angle}deg)`;
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, []);

  const angleOf = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return pointerAngle(
      event.clientX - (box.left + box.width / 2),
      event.clientY - (box.top + box.height / 2),
    );
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!canSpin || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, last: angleOf(event), moved: 0, samples: [] };
    setDragging(true);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state || state.id !== event.pointerId) return;
    const angle = angleOf(event);
    const delta = angleDelta(state.last, angle);
    state.last = angle;
    state.moved += delta;
    const now = performance.now();
    state.samples = [...state.samples, { at: now, delta }].filter(
      (sample) => now - sample.at <= VELOCITY_WINDOW_MS,
    );
    setOffset(state.moved);
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state || state.id !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
    setOffset(0);
    const from = rotation + state.moved;
    if (Math.abs(state.moved) < CLICK_MAX_DEG) {
      onSpin();
      return;
    }
    const now = performance.now();
    const recent = state.samples.filter((sample) => now - sample.at <= VELOCITY_WINDOW_MS);
    const span = recent.length > 1 ? Math.max(16, now - recent[0].at) : VELOCITY_WINDOW_MS;
    const speed = recent.reduce((sum, sample) => sum + sample.delta, 0) / span;
    if (Math.abs(speed) >= FLICK_MIN_SPEED) {
      onSpin({ from, turns: flickTurns(speed), direction: speed < 0 ? -1 : 1 });
    } else {
      onRest(from);
    }
  };

  const onPointerCancel = () => {
    if (!drag.current) return;
    const from = rotation + drag.current.moved;
    drag.current = null;
    setDragging(false);
    setOffset(0);
    onRest(from);
  };

  const shown = rotation + offset;

  return (
    <div
      className="@container relative mt-[5%] aspect-square w-[min(760px,100%,calc(100dvh-210px))] min-w-[260px]"
      data-testid="wheel"
      data-rotation={rotation}
      data-sectors={count}
      data-dragging={dragging || undefined}
    >
      {/* Strelka: yuqori dumaloq bosh atrofida (pivot) qayishadi. Joylashuv — tashqi span'da,
          burilish (rAF fizikasi) — ichkisida (translate va rotate bir-birini bosib ketmasin). */}
      <span
        aria-hidden
        className="pointer-events-none absolute top-[-5.5%] left-1/2 z-[3] w-[10%] -translate-x-1/2"
      >
        <span
          ref={pointerRef}
          className="block origin-[50%_26%] drop-shadow-[0_4px_0_rgb(15_23_42/0.25)] will-change-transform"
        >
          <svg viewBox="0 0 60 84" className="block h-auto w-full">
            <path
              d="M30 82 L8 34 A24 24 0 1 1 52 34 Z"
              fill="var(--color-game-boot)"
              stroke="white"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <circle cx="30" cy="22" r="9" fill="var(--color-game-gold)" />
          </svg>
        </span>
      </span>
      <div
        aria-hidden
        className="absolute inset-0 rounded-full border-[2.4cqw] border-white shadow-[0_0_0_2px_var(--color-border),0_10px_0_var(--color-border)]"
      />
      {/* Halqadagi pinlar — strelka shularga urilib tiqillaydi. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-[1]"
        style={{
          transform: `rotate(${shown}deg)`,
          transition: spinning
            ? `transform ${WHEEL_SPIN_SECONDS}s cubic-bezier(${WHEEL_SPIN_EASE.join(",")})`
            : undefined,
        }}
      >
        {sectors.map((index) => (
          <span
            key={index}
            className="absolute inset-0"
            style={{ transform: `rotate(${index * size}deg)` }}
          >
            <span className="bg-game-boot absolute top-[0.6cqw] left-1/2 size-[1.4cqw] -translate-x-1/2 rounded-full ring-2 ring-white" />
          </span>
        ))}
      </div>
      <div
        ref={discRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        aria-hidden
        className={cn(
          "game-wheel-disc absolute inset-[2.4cqw] touch-none overflow-hidden rounded-full select-none",
          canSpin && (dragging ? "cursor-grabbing" : "cursor-grab"),
        )}
        style={{
          background: wheelGradient(count),
          transform: `rotate(${shown}deg)`,
          transition: spinning
            ? `transform ${WHEEL_SPIN_SECONDS}s cubic-bezier(${WHEEL_SPIN_EASE.join(",")})`
            : undefined,
        }}
      >
        {current !== null && (
          <div
            className="game-anim-flash absolute inset-0"
            style={{
              background: `conic-gradient(from ${current * size}deg, rgb(255 255 255 / 0.3) 0 ${size}deg, transparent 0)`,
            }}
          />
        )}
        {sectors.map((index) => (
          <div
            key={index}
            className="absolute inset-0"
            style={{ transform: `rotate(${index * size + size / 2}deg)` }}
          >
            <span
              data-testid="wheel-sector-label"
              className={cn(
                "absolute top-[11%] left-1/2 -translate-x-1/2 -translate-y-1/2 font-black text-white tabular-nums transition-[scale] duration-300 [text-shadow:0_2px_0_rgb(0_0_0/0.22)]",
                labelSize(count),
                current === index && "scale-[1.35]",
              )}
            >
              {labels[index] ?? index + 1}
            </span>
          </div>
        ))}
        {count > 1 &&
          sectors.map((index) => (
            <div
              key={index}
              className="absolute inset-0"
              style={{ transform: `rotate(${index * size}deg)` }}
            >
              <span className="absolute top-0 left-1/2 h-1/2 w-0.5 -translate-x-1/2 bg-white/70" />
            </div>
          ))}
      </div>
      {dropped && (
        // Strelka ostidagi bo'lak (o'ynalgan sektor kattaligida) charxdan uzilib pastga tushadi.
        <div
          key={dropped.id}
          aria-hidden
          data-testid="wheel-dropped"
          className="game-wheel-disc game-anim-sector-drop pointer-events-none absolute inset-[2.4cqw] z-[2] rounded-full"
          style={{
            background: `conic-gradient(from ${-dropped.size / 2}deg, ${sectorFill(dropped.color)} 0 ${dropped.size}deg, transparent 0)`,
          }}
        >
          <span
            className={cn(
              "absolute top-[11%] left-1/2 -translate-x-1/2 -translate-y-1/2 font-black text-white tabular-nums [text-shadow:0_2px_0_rgb(0_0_0/0.22)]",
              labelSize(count + 1),
            )}
          >
            {dropped.label}
          </span>
        </div>
      )}
      <button
        type="button"
        onClick={() => onSpin()}
        disabled={!canSpin}
        aria-label={t("spinLabel")}
        data-testid="wheel-spin"
        className={cn(
          "absolute top-1/2 left-1/2 z-[2] size-[23%] -translate-1/2 rounded-full border-[1.6cqw] border-white bg-[var(--game)] text-[2.6cqw] font-black text-white uppercase shadow-[0_6px_0_var(--game-deep)]",
          "focus-visible:ring-game-gold focus-visible:ring-4 focus-visible:outline-none",
          canSpin ? "game-anim-pulse-ring hover:brightness-110" : "cursor-default opacity-75",
        )}
      >
        {t("spin")}
      </button>
    </div>
  );
}
