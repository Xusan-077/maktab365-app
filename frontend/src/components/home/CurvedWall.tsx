"use client";

import { useEffect, useRef, type PointerEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import { INTRO_MS, playIntro } from "./intro";
import { ringFrame, ringOrder, ringPercent, ringShift, ringStyle } from "./ring";
import { wallOffset, wallStyle } from "./wall";

/** O'z-o'zidan aylanish tezligi (karta/soniya). */
const DRIFT = 0.22;
/** Shuncha piksel surilsa — bu bosish emas, aylantirish. */
const DRAG_SLOP = 6;

/** Kirish: xuddi shu kartalar avval halqa bo'lib teriladi, so'ng lentadek karuselga oqib kiradi. */
function paintRing(
  cards: HTMLCollection,
  position: number,
  progress: number,
  lean: { x: number; y: number; toX: number; toY: number },
) {
  lean.x += (lean.toX - lean.x) * 0.08;
  lean.y += (lean.toY - lean.y) * 0.08;
  const count = cards.length;
  const width = (cards[0] as HTMLElement).offsetWidth || 1;
  const screen = document.documentElement;
  const wall = cards[0]!.parentElement!.getBoundingClientRect();
  const view = {
    progress,
    lean,
    ...ringFrame(
      screen.clientWidth / width,
      screen.clientHeight / width,
      (wall.top + wall.height / 2) / width,
    ),
  };
  const shift = ringShift(progress, count) - position;
  for (let index = 0; index < count; index += 1) {
    const order = ringOrder(index, count);
    const style = ringStyle(order + shift, order, count, view);
    Object.assign((cards[index] as HTMLElement).style, style);
  }
  const counter = document.querySelector("[data-intro-count]");
  if (counter) counter.textContent = `${ringPercent(progress)}%`;
}

/**
 * Egri 3D devor bo'lib aylanadigan qator (bosh sahifa muqovalari va unvonlari): sichqoncha yoki
 * barmoq bilan aylantiriladi. Kursor ustida, fokusda, ekrandan tashqarida va
 * `prefers-reduced-motion` da o'z-o'zidan aylanmaydi. `--card` (element eni) va balandlik — `className` da.
 */
export function CurvedWall({
  label,
  items,
  reverse = false,
  entrance = false,
  className,
  ...rest
}: {
  label: string;
  items: ReactNode[];
  /** Teskari yo'nalishda aylanadi. */
  reverse?: boolean;
  /** Sahifaga kirish animatsiyasini shu devor ijro etadi (`intro.ts`). */
  entrance?: boolean;
  className?: string;
  "data-testid"?: string;
}) {
  const stage = useRef<HTMLUListElement>(null);
  const state = useRef({ position: 0, speed: 0, held: false, paused: false, x: 0, moved: 0 });
  const introStart = useRef<number | null>(null);
  const lean = useRef({ x: 0, y: 0, toX: 0, toY: 0 });

  const paint = () => {
    const cards = stage.current?.children;
    if (!cards) return;
    const playing = introStart.current !== null && document.documentElement.dataset.intro === "run";
    if (playing) {
      const progress = (performance.now() - introStart.current!) / INTRO_MS;
      return paintRing(cards, state.current.position, progress, lean.current);
    }
    for (let index = 0; index < cards.length; index += 1) {
      const style = wallStyle(wallOffset(index, state.current.position, cards.length));
      Object.assign((cards[index] as HTMLElement).style, style);
    }
  };

  useEffect(() => {
    const list = stage.current;
    if (!list) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let last = 0;
    const tick = (now: number) => {
      const current = state.current;
      const seconds = Math.min(0.05, (now - (last || now)) / 1000);
      last = now;
      const drift = current.paused || still.matches ? 0 : reverse ? -DRIFT : DRIFT;
      if (!current.held) {
        current.speed += (drift - current.speed) * Math.min(1, seconds * 2);
        current.position += current.speed * seconds;
        paint();
      }
      frame = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      last = 0;
      if (entry?.isIntersecting) frame = requestAnimationFrame(tick);
    });
    observer.observe(list);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [reverse]);

  useEffect(() => {
    if (!entrance || !stage.current) return;
    const follow = (event: globalThis.PointerEvent) => {
      lean.current.toX = event.clientX / window.innerWidth - 0.5;
      lean.current.toY = event.clientY / window.innerHeight - 0.5;
    };
    window.addEventListener("pointermove", follow, { passive: true });
    const stop = playIntro(stage.current, (startedAt) => {
      introStart.current = startedAt;
    });
    return () => {
      window.removeEventListener("pointermove", follow);
      stop();
    };
  }, [entrance]);

  const cardWidth = () =>
    (stage.current?.firstElementChild as HTMLElement | null)?.offsetWidth || 1;

  const onPointerDown = (event: PointerEvent) => {
    Object.assign(state.current, { held: true, x: event.clientX, moved: 0, speed: 0 });
  };
  const onPointerMove = (event: PointerEvent) => {
    const current = state.current;
    if (!current.held) return;
    const shift = event.clientX - current.x;
    current.x = event.clientX;
    current.moved += Math.abs(shift);
    if (current.moved > DRAG_SLOP) stage.current?.setPointerCapture(event.pointerId);
    current.position -= shift / cardWidth();
    current.speed = (-shift / cardWidth()) * 60;
    paint();
  };
  const release = () => {
    state.current.held = false;
  };

  return (
    <ul
      ref={stage}
      aria-label={label}
      {...rest}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={release}
      onPointerCancel={release}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") state.current.paused = true;
      }}
      onPointerLeave={() => {
        state.current.paused = false;
        release();
      }}
      onBlur={() => {
        state.current.paused = false;
      }}
      onClickCapture={(event) => {
        if (state.current.moved <= DRAG_SLOP) return;
        event.preventDefault();
        event.stopPropagation();
      }}
      className={cn(
        "relative w-full cursor-grab touch-pan-y overflow-hidden select-none [perspective:calc(var(--card)*5.5)] active:cursor-grabbing",
        className,
      )}
    >
      {items.map((item, index) => (
        <li
          key={index}
          style={wallStyle(wallOffset(index, 0, items.length))}
          onFocus={() => {
            Object.assign(state.current, { paused: true, speed: 0, position: index });
            paint();
          }}
          className="absolute inset-y-0 left-1/2 -ml-[calc(var(--card)/2)] flex w-[var(--card)] items-center will-change-transform"
        >
          <div className="w-full">{item}</div>
        </li>
      ))}
    </ul>
  );
}
