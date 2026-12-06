"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import { STAGE_HEIGHT, STAGE_WIDTH } from "@/lib/presentation-demo/background";
import {
  seeded,
  type BgEngine,
  type EffectPalette,
  type Pointer,
  type Rgb,
} from "./effects/engine";
import type { CanvasTemplateId } from "@/lib/presentation-demo/bg-effects";
import { TEMPLATE_ENGINES } from "./effects/registry";

const PALETTE_VARS: Record<keyof EffectPalette, string> = {
  bg2: "--pd-bg-2",
  bg3: "--pd-bg-3",
  pop: "--pd-pop",
  light: "--pd-on-bg",
};

/** «rgb(1, 2, 3)» yoki «color(srgb 0.1 0.2 0.3)» → Rgb. */
function parseColor(value: string): Rgb {
  const numbers = (value.match(/[\d.]+/g) ?? []).map(Number);
  const scale = value.startsWith("color(") ? 255 : 1;
  const [r = 255, g = 255, b = 255] = numbers;
  return { r: Math.round(r * scale), g: Math.round(g * scale), b: Math.round(b * scale) };
}

/** Tema ranglari: `light-dark()` ni brauzer hal qilishi uchun yordamchi element orqali o'qiladi. */
function readPalette(host: HTMLElement): EffectPalette {
  const probe = document.createElement("span");
  probe.style.display = "none";
  host.appendChild(probe);
  const read = (name: string) => {
    probe.style.color = `var(${name})`;
    return parseColor(getComputedStyle(probe).color);
  };
  const palette = Object.fromEntries(
    Object.entries(PALETTE_VARS).map(([key, name]) => [key, read(name)]),
  ) as unknown as EffectPalette;
  probe.remove();
  return palette;
}

const INTERACTIVE = "button, a, input, select, textarea, [role='button']";

/**
 * Fan shablonining interaktiv canvas foni (1920×1080 sahna ichida). Kursor/barmoq bilan o'zaro ta'sir, bosilganda
 * portlash, `index` o'zgarganda — turtki. `intensity` ga silliq o'tadi. `still` (katalog kartasi) va
 * `prefers-reduced-motion` da — bitta statik kadr, tinglovchilarsiz. Tab yashirinsa rAF o'zi to'xtaydi.
 */
export function CanvasBg({
  template,
  index = 0,
  intensity = 1,
  still = false,
}: {
  template: CanvasTemplateId;
  index?: number;
  intensity?: number;
  still?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<BgEngine | null>(null);
  const timeRef = useRef(0);
  const intensityRef = useRef(intensity);
  const reduced = useReducedMotion() ?? false;
  const animate = !still && !reduced;
  // Katalog kartasida — yarim o'lcham (xotira), sahnada — to'liq.
  const resolution = still ? 0.5 : 1;

  useEffect(() => {
    intensityRef.current = intensity;
  }, [intensity]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const engine = TEMPLATE_ENGINES[template](seeded(template.length * 7919 + 17));
    engineRef.current = engine;
    let palette = readPalette(canvas.parentElement ?? canvas);
    const pointer: Pointer = { x: 0, y: 0, active: false };
    let level = intensityRef.current;

    const draw = (t: number, dt: number) => {
      ctx.setTransform(resolution, 0, 0, resolution, 0, 0);
      ctx.clearRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
      level += (intensityRef.current - level) * Math.min(1, dt * 3);
      engine.frame({ ctx, t, dt, pointer, palette, intensity: level });
    };

    const refreshPalette = () => {
      palette = readPalette(canvas.parentElement ?? canvas);
      if (!animate) draw(timeRef.current, 0);
    };
    const observer = new MutationObserver(refreshPalette);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "class", "style"],
    });
    const scheme = window.matchMedia("(prefers-color-scheme: dark)");
    scheme.addEventListener("change", refreshPalette);
    const cleanupPalette = () => {
      observer.disconnect();
      scheme.removeEventListener("change", refreshPalette);
    };

    if (!animate) {
      // Statik kadr: simulyatsiyani bir oz «yugurtirib», chiroyli holatda to'xtatamiz.
      for (let step = 1; step <= 90; step += 1) {
        timeRef.current = step / 30;
        draw(timeRef.current, 1 / 30);
      }
      return () => {
        cleanupPalette();
        engineRef.current = null;
      };
    }

    const toStage = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const inside =
        event.clientX >= rect.left &&
        event.clientX <= rect.right &&
        event.clientY >= rect.top &&
        event.clientY <= rect.bottom;
      return {
        inside,
        x: ((event.clientX - rect.left) / rect.width) * STAGE_WIDTH,
        y: ((event.clientY - rect.top) / rect.height) * STAGE_HEIGHT,
      };
    };
    const onMove = (event: PointerEvent) => {
      const point = toStage(event);
      pointer.x = point.x;
      pointer.y = point.y;
      pointer.active = point.inside;
    };
    const onDown = (event: PointerEvent) => {
      const point = toStage(event);
      if (!point.inside) return;
      if (event.target instanceof Element && event.target.closest(INTERACTIVE)) return;
      pointer.x = point.x;
      pointer.y = point.y;
      pointer.active = true;
      engine.burst(point.x, point.y, timeRef.current);
    };
    const onUp = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") pointer.active = false;
    };
    const onLeave = () => {
      pointer.active = false;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    window.addEventListener("pointercancel", onUp, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);

    let frame = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      timeRef.current += dt;
      draw(timeRef.current, dt);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      cleanupPalette();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      engineRef.current = null;
    };
  }, [template, animate, resolution]);

  // Slayd almashdi — fonga turtki (birinchi ko'rsatishda emas).
  const shownIndex = useRef(index);
  useEffect(() => {
    if (index === shownIndex.current) return;
    shownIndex.current = index;
    engineRef.current?.pulse(timeRef.current);
  }, [index]);

  return (
    <canvas
      ref={canvasRef}
      width={STAGE_WIDTH * resolution}
      height={STAGE_HEIGHT * resolution}
      className="pointer-events-none absolute inset-0 size-full"
      aria-hidden
      data-testid="slide-bg"
      data-template={template}
    />
  );
}
