import { richness } from "@/lib/presentation-demo/bg-effects";
import { dropOld, drawRipples, H, lerp, rgba, W, type EngineFactory, type Ripple } from "./engine";

/**
 * Biologiya: yuqoriga suzuvchi hujayralar (membrana + yadro) va o'ng chetda aylanuvchi DNK spirali.
 * Kursor hujayralarni yumshoq itaradi va DNK'ning o'sha joyini «yechadi» (zanjirlar ochiladi,
 * juftliklar yonadi). Yirik hujayrani bosish uni ikkiga BO'LADI (mitoz), bo'sh joy — pufakchalar.
 * Slayd almashganda hujayralar turtiladi va spiral tezroq aylanadi.
 */
interface Cell {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  phase: number;
  nucleus: "pop" | "dark" | "none";
  /** Bo'linishdan keyin o'sib chiqish (0…1). */
  grow: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
}

const MAX_CELLS = 30;
const REPEL = 200;
const RUNG = 34;
/** DNK «yechilishi» har juftlik uchun (0…1), kursor ketgach asta yopiladi. */
const RUNGS = Math.ceil((H + 2 * RUNG) / RUNG) + 1;

export const bioCellsEngine: EngineFactory = (random) => {
  const makeCell = (y?: number): Cell => {
    const r = 22 + random() ** 2 * 110;
    const pick = random();
    return {
      x: random() * W * 0.85,
      y: y ?? random() * H,
      r,
      vx: 0,
      vy: 0,
      phase: random() * Math.PI * 2,
      nucleus: pick < 0.22 ? "pop" : pick < 0.75 ? "dark" : "none",
      grow: 1,
    };
  };
  let cells: Cell[] = Array.from({ length: 22 }, () => makeCell());
  let sparks: Spark[] = [];
  let ripples: Ripple[] = [];
  const open = new Float32Array(RUNGS);
  let twist = 0;
  let twistSpeed = 0.9;

  const spray = (x: number, y: number, count: number) => {
    for (let index = 0; index < count; index += 1) {
      const angle = random() * Math.PI * 2;
      const speed = 220 + random() * 380;
      sparks.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 5 + random() * 12,
        life: 1,
      });
    }
  };

  return {
    burst(x, y, t) {
      ripples.push({ x, y, t0: t });
      const hit = cells.find((cell) => Math.hypot(cell.x - x, cell.y - y) < cell.r);
      if (hit && hit.r > 40) {
        const angle = random() * Math.PI * 2;
        const r = hit.r / Math.SQRT2;
        cells = cells.filter((cell) => cell !== hit);
        for (const sign of [1, -1]) {
          cells.push({
            ...hit,
            r,
            x: hit.x + Math.cos(angle) * r * 0.4 * sign,
            y: hit.y + Math.sin(angle) * r * 0.4 * sign,
            vx: Math.cos(angle) * 260 * sign,
            vy: Math.sin(angle) * 260 * sign,
            grow: 0.6,
          });
        }
        if (cells.length > MAX_CELLS) {
          cells.sort((a, b) => b.r - a.r);
          cells = cells.slice(0, MAX_CELLS);
        }
      } else {
        spray(x, y, 14);
      }
    },
    pulse() {
      for (const cell of cells) cell.vy -= 160 + random() * 120;
      twistSpeed = 5;
    },
    frame({ ctx, t, dt, pointer, palette, intensity }) {
      ripples = dropOld(ripples, t, 1.6);
      const rich = richness(intensity);
      const alpha = 0.55 + 0.45 * intensity;

      // --- DNK spirali (o'ng chet; title'da kengroq va ichkariroq). ---
      twistSpeed += (0.9 - twistSpeed) * Math.min(1, dt * 1.5);
      twist += twistSpeed * dt;
      const helixX = lerp(W - 110, W - 300, rich);
      const amplitude = lerp(62, 110, rich);
      const strand = (y: number, side: 1 | -1, extra: number) => {
        const angle = y * 0.011 + twist + (side === 1 ? 0 : Math.PI);
        return {
          x: helixX + Math.sin(angle) * (amplitude + extra),
          depth: Math.cos(angle),
        };
      };
      for (let rung = 0; rung < RUNGS; rung += 1) {
        const y = rung * RUNG - RUNG;
        const near =
          pointer.active && Math.abs(pointer.x - helixX) < 300
            ? Math.exp(-((y - pointer.y) ** 2) / (2 * 90 * 90))
            : 0;
        open[rung] += (near - open[rung]) * Math.min(1, dt * (near > open[rung] ? 6 : 1.2));
      }
      // Zanjirlar (orqa tomon xiraroq).
      for (const side of [1, -1] as const) {
        ctx.beginPath();
        for (let rung = 0; rung < RUNGS; rung += 1) {
          const y = rung * RUNG - RUNG;
          const point = strand(y, side, open[rung] * 90);
          const x = point.x + side * open[rung] * 50;
          if (rung === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = rgba(palette.light, 0.32 * alpha);
        ctx.lineWidth = 7;
        ctx.lineJoin = "round";
        ctx.stroke();
      }
      // Juftliklar (asoslar): oldingisi yorqinroq, ochilganlari urg'u rangida.
      for (let rung = 0; rung < RUNGS; rung += 1) {
        const y = rung * RUNG - RUNG;
        const a = strand(y, 1, open[rung] * 90);
        const b = strand(y, -1, open[rung] * 90);
        const ax = a.x + open[rung] * 50;
        const bx = b.x - open[rung] * 50;
        const front = (a.depth + 1) / 2;
        const gap = open[rung] * 0.45;
        ctx.lineWidth = 6;
        ctx.lineCap = "round";
        const mid = (ax + bx) / 2;
        ctx.strokeStyle =
          open[rung] > 0.15
            ? rgba(palette.pop, 0.6 + 0.4 * open[rung])
            : rgba(rung % 2 === 0 ? palette.pop : palette.bg3, (0.3 + 0.5 * front) * alpha);
        ctx.beginPath();
        ctx.moveTo(ax, y);
        ctx.lineTo(lerp(ax, mid, 1 - gap), y);
        ctx.moveTo(bx, y);
        ctx.lineTo(lerp(bx, mid, 1 - gap), y);
        ctx.stroke();
        for (const end of [
          { x: ax, depth: a.depth },
          { x: bx, depth: b.depth },
        ]) {
          ctx.beginPath();
          ctx.arc(end.x, y, 7 + 3 * end.depth, 0, Math.PI * 2);
          ctx.fillStyle = rgba(palette.light, (0.35 + 0.4 * ((end.depth + 1) / 2)) * alpha);
          ctx.fill();
        }
      }

      // --- Hujayralar. ---
      for (const cell of cells) {
        const rise = (14 + 1600 / cell.r) * 0.55;
        cell.vx += Math.sin(t * 0.7 + cell.phase) * 14 * dt;
        if (pointer.active) {
          const dx = cell.x - pointer.x;
          const dy = cell.y - pointer.y;
          const distance = Math.hypot(dx, dy) || 1;
          const reach = REPEL + cell.r;
          if (distance < reach) {
            const force = (1 - distance / reach) * 1500 * dt;
            cell.vx += (dx / distance) * force;
            cell.vy += (dy / distance) * force;
          }
        }
        const damping = Math.min(1, dt * 1.8);
        cell.vx += (0 - cell.vx) * damping;
        cell.vy += (-rise - cell.vy) * damping;
        cell.x += cell.vx * dt;
        cell.y += cell.vy * dt;
        cell.grow = Math.min(1, cell.grow + dt * 0.8);
        if (cell.y < -cell.r - 20) Object.assign(cell, makeCell(H + cell.r + 20));
        if (cell.x < -cell.r - 40) cell.x = W + cell.r;
        if (cell.x > W + cell.r + 40) cell.x = -cell.r;
      }

      for (const cell of cells) {
        const wobble = 1 + Math.sin(t * 1.3 + cell.phase) * 0.04;
        const r = cell.r * wobble * (0.85 + 0.15 * cell.grow);
        const near =
          pointer.active && Math.hypot(cell.x - pointer.x, cell.y - pointer.y) < cell.r + 120;
        ctx.beginPath();
        ctx.ellipse(cell.x, cell.y, r, r / wobble ** 2, Math.sin(cell.phase) * 0.6, 0, Math.PI * 2);
        ctx.fillStyle = rgba(palette.bg3, 0.5 * alpha);
        ctx.fill();
        ctx.lineWidth = Math.max(3, r * 0.06);
        ctx.strokeStyle = near ? rgba(palette.pop, 0.9) : rgba(palette.light, 0.16 * alpha);
        ctx.stroke();
        if (cell.nucleus !== "none") {
          const offset = r * 0.28;
          ctx.beginPath();
          ctx.arc(
            cell.x + Math.cos(cell.phase + t * 0.2) * offset,
            cell.y + Math.sin(cell.phase + t * 0.2) * offset,
            r * 0.3,
            0,
            Math.PI * 2,
          );
          ctx.fillStyle =
            cell.nucleus === "pop" ? rgba(palette.pop, 0.75 * alpha) : rgba(palette.bg2, 0.85);
          ctx.fill();
        }
      }

      sparks = sparks.filter((spark) => spark.life > 0);
      for (const spark of sparks) {
        spark.vx *= 1 - Math.min(1, dt * 2.5);
        spark.vy = spark.vy * (1 - Math.min(1, dt * 2.5)) - 60 * dt;
        spark.x += spark.vx * dt;
        spark.y += spark.vy * dt;
        spark.life -= dt * 0.6;
        ctx.beginPath();
        ctx.arc(spark.x, spark.y, spark.r * (0.6 + 0.4 * spark.life), 0, Math.PI * 2);
        ctx.strokeStyle = rgba(palette.light, 0.5 * spark.life);
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      drawRipples(ctx, ripples, t, palette.light, 520, 1.2);
    },
  };
};
