import { richness } from "@/lib/presentation-demo/bg-effects";
import { dropOld, drawRipples, H, lerp, rgba, W, type EngineFactory, type Ripple } from "./engine";

/**
 * Matematika: katak daftar to'ri — sichqoncha atrofida linza kabi egiladi; fonda «nafas oluvchi»
 * parabola; suzib yuruvchi formulalar (π, √x, Σ…) kursordan qochadi. Title/end'da kursor orqali
 * koordinata o'qlari va «(x; y)». Bosish — to'r bo'ylab to'lqin, slayd almashishi — markazdan to'lqin.
 */
const STEP = 60;
const COLS = Math.ceil(W / STEP) + 3;
const ROWS = Math.ceil(H / STEP) + 3;
const LENS = 190;
const RIPPLE_SPEED = 720;
const RIPPLE_LIFE = 2.2;
/** Matematik belgilar (UI matni emas — formulalar). */
const SYMBOLS = [
  "π",
  "√x",
  "Σ",
  "∞",
  "x²",
  "∫",
  "Δ",
  "θ",
  "≈",
  "f(x)",
  "∠",
  "a²+b²",
  "÷",
  "y=kx",
  "√2",
  "±",
];

interface Glyph {
  text: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  bx: number;
  by: number;
  size: number;
  spin: number;
  angle: number;
}

const formatUnit = (value: number) => {
  const rounded = Math.round(value * 10) / 10;
  return (rounded < 0 ? "−" : "") + Math.abs(rounded).toFixed(1);
};

export const mathGridEngine: EngineFactory = (random) => {
  let ripples: Ripple[] = [];
  const xs = new Float32Array(COLS * ROWS);
  const ys = new Float32Array(COLS * ROWS);
  const glow = new Float32Array(COLS * ROWS);
  const glyphs: Glyph[] = SYMBOLS.map((text) => {
    const angle = random() * Math.PI * 2;
    const speed = 6 + random() * 12;
    return {
      text,
      x: random() * W,
      y: random() * H,
      vx: 0,
      vy: 0,
      bx: Math.cos(angle) * speed,
      by: Math.sin(angle) * speed,
      size: 44 + random() * 56,
      spin: (random() - 0.5) * 0.2,
      angle: (random() - 0.5) * 0.5,
    };
  });

  const kickGlyphs = (x: number, y: number, power: number) => {
    for (const glyph of glyphs) {
      const dx = glyph.x - x;
      const dy = glyph.y - y;
      const distance = Math.hypot(dx, dy) || 1;
      if (distance < 460) {
        const kick = (1 - distance / 460) * power;
        glyph.vx += (dx / distance) * kick;
        glyph.vy += (dy / distance) * kick;
        glyph.spin += (random() - 0.5) * 2;
      }
    }
  };

  return {
    burst(x, y, t) {
      ripples.push({ x, y, t0: t });
      kickGlyphs(x, y, 700);
    },
    pulse(t) {
      ripples.push({ x: W * 0.72, y: H * 0.5, t0: t });
      kickGlyphs(W * 0.72, H * 0.5, 400);
    },
    frame({ ctx, t, dt, pointer, palette, intensity }) {
      ripples = dropOld(ripples, t, RIPPLE_LIFE);
      const rich = richness(intensity);
      const lensPower = 74 * (0.5 + 0.5 * intensity);

      const displace = (px: number, py: number, index: number) => {
        let ox = Math.sin(py * 0.006 + t * 0.8) * 5 + Math.sin(px * 0.004 - t * 0.5) * 3;
        let oy = Math.cos(px * 0.005 + t * 0.7) * 5;
        let light = 0;
        if (pointer.active) {
          const dx = px - pointer.x;
          const dy = py - pointer.y;
          const distance = Math.hypot(dx, dy) || 1;
          const force = Math.exp(-(distance * distance) / (2 * LENS * LENS));
          ox += (dx / distance) * force * lensPower;
          oy += (dy / distance) * force * lensPower;
          light = force;
        }
        for (const ripple of ripples) {
          const age = t - ripple.t0;
          const dx = px - ripple.x;
          const dy = py - ripple.y;
          const distance = Math.hypot(dx, dy) || 1;
          const band = (distance - age * RIPPLE_SPEED) / 80;
          const wave = Math.exp(-band * band) * 34 * Math.exp(-age * 1.3);
          ox += (dx / distance) * wave;
          oy += (dy / distance) * wave;
          light = Math.max(light, wave / 34);
        }
        xs[index] = px + ox;
        ys[index] = py + oy;
        glow[index] = light;
      };

      for (let row = 0; row < ROWS; row += 1) {
        for (let col = 0; col < COLS; col += 1) {
          displace((col - 1) * STEP, (row - 1) * STEP, row * COLS + col);
        }
      }

      // To'r chiziqlari: har 5-chiziq qalinroq (daftar «katta katagi»).
      for (const major of [false, true]) {
        ctx.lineWidth = major ? 3 : 1.5;
        ctx.strokeStyle = major ? rgba(palette.bg3, 0.9) : rgba(palette.bg3, 0.5);
        ctx.beginPath();
        for (let row = 0; row < ROWS; row += 1) {
          if (((row - 1) % 5 === 0) !== major) continue;
          for (let col = 0; col < COLS; col += 1) {
            const index = row * COLS + col;
            if (col === 0) ctx.moveTo(xs[index], ys[index]);
            else ctx.lineTo(xs[index], ys[index]);
          }
        }
        for (let col = 0; col < COLS; col += 1) {
          if (((col - 1) % 5 === 0) !== major) continue;
          for (let row = 0; row < ROWS; row += 1) {
            const index = row * COLS + col;
            if (row === 0) ctx.moveTo(xs[index], ys[index]);
            else ctx.lineTo(xs[index], ys[index]);
          }
        }
        ctx.stroke();
      }

      // Tugunlar: kursor/to'lqin yaqinida kattalashib, urg'u rangida yonadi.
      for (let index = 0; index < xs.length; index += 1) {
        const light = glow[index];
        if (light < 0.12) continue;
        ctx.beginPath();
        ctx.arc(xs[index], ys[index], 2.5 + light * 6, 0, Math.PI * 2);
        ctx.fillStyle = rgba(palette.pop, 0.35 + light * 0.6);
        ctx.fill();
      }

      // Suzuvchi formulalar.
      for (const glyph of glyphs) {
        if (pointer.active) {
          const dx = glyph.x - pointer.x;
          const dy = glyph.y - pointer.y;
          const distance = Math.hypot(dx, dy) || 1;
          if (distance < 240) {
            const push = (1 - distance / 240) * 1400 * dt;
            glyph.vx += (dx / distance) * push;
            glyph.vy += (dy / distance) * push;
          }
        }
        const back = Math.min(1, dt * 1.4);
        glyph.vx += (glyph.bx - glyph.vx) * back;
        glyph.vy += (glyph.by - glyph.vy) * back;
        glyph.spin += (Math.sign(glyph.spin) * 0.05 - glyph.spin) * back;
        glyph.x += glyph.vx * dt;
        glyph.y += glyph.vy * dt;
        glyph.angle += glyph.spin * dt;
        const margin = glyph.size * 2;
        if (glyph.x < -margin) glyph.x = W + margin;
        if (glyph.x > W + margin) glyph.x = -margin;
        if (glyph.y < -margin) glyph.y = H + margin;
        if (glyph.y > H + margin) glyph.y = -margin;

        const near = pointer.active && Math.hypot(glyph.x - pointer.x, glyph.y - pointer.y) < 300;
        ctx.save();
        ctx.translate(glyph.x, glyph.y);
        ctx.rotate(glyph.angle);
        ctx.font = `italic 700 ${glyph.size}px "Cambria Math", Cambria, Georgia, serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        // Chap yarmida (sarlavha zonasi) xiraroq — matn bilan to'qnashmasin.
        const textZone = lerp(0.35, 1, Math.min(1, Math.max(0, (glyph.x - W * 0.3) / (W * 0.3))));
        ctx.fillStyle = near
          ? rgba(palette.pop, 0.85)
          : rgba(palette.light, lerp(0.12, 0.2, rich) * textZone);
        ctx.fillText(glyph.text, 0, 0);
        ctx.restore();
      }

      // Parabola: uchi sekin suzadi, shoxlari «nafas oladi».
      const vertexX = W * 0.76 + Math.sin(t * 0.25) * 110;
      const vertexY = H * 0.86 + Math.cos(t * 0.31) * 30;
      const a = 0.0042 * (1 + 0.25 * Math.sin(t * 0.45));
      ctx.beginPath();
      for (let x = vertexX - 560; x <= vertexX + 560; x += 14) {
        const y = vertexY - a * (x - vertexX) ** 2;
        if (x === vertexX - 560) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = rgba(palette.pop, 0.35 + 0.35 * intensity);
      ctx.lineWidth = 8;
      ctx.lineCap = "round";
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(vertexX, vertexY, 14, 0, Math.PI * 2);
      ctx.fillStyle = rgba(palette.pop, 0.85);
      ctx.fill();

      drawRipples(ctx, ripples, t, palette.pop, RIPPLE_SPEED, 1.4);

      // Kursor orqali koordinata o'qlari va (x; y) — faqat title/end'da (kontent matniga xalal bermasin).
      if (pointer.active && rich > 0.8) {
        ctx.save();
        ctx.setLineDash([10, 12]);
        ctx.strokeStyle = rgba(palette.light, 0.28 * rich);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, pointer.y);
        ctx.lineTo(W, pointer.y);
        ctx.moveTo(pointer.x, 0);
        ctx.lineTo(pointer.x, H);
        ctx.stroke();
        ctx.restore();
        const label = `(${formatUnit((pointer.x - W / 2) / STEP)}; ${formatUnit((H / 2 - pointer.y) / STEP)})`;
        ctx.font = "700 26px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
        const width = ctx.measureText(label).width;
        const left = Math.min(pointer.x + 24, W - width - 40);
        const top = Math.max(pointer.y - 58, 16);
        ctx.fillStyle = rgba(palette.pop, 0.95);
        ctx.beginPath();
        ctx.roundRect(left, top, width + 28, 42, 12);
        ctx.fill();
        ctx.fillStyle = "rgba(20,22,40,0.92)";
        ctx.fillText(label, left + 14, top + 30);
      }
    },
  };
};
