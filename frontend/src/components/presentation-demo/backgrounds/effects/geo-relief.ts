import { richness } from "@/lib/presentation-demo/bg-effects";
import { H, lerp, rgba, star8Path, W, type EngineFactory } from "./engine";

/**
 * Geografiya: topografik xarita — oqib turuvchi izogipsalar (har 5-chiziq qalin «indeks» chizig'i),
 * kursor ostida «tepalik» paydo bo'ladi va chiziqlar uni aylanib o'tadi. O'ngda meridian va
 * parallellardan iborat aylanuvchi globus (shaharlar nuqtasi bilan): kursor globus ustida bo'lsa,
 * uni o'sha tomonga buradi, bosish — tez aylantiradi. Title/end'da chap pastda kompas: strelkasi
 * kursorga buriladi. Bosish — o'sib, so'ng pasayuvchi tepalik; slayd almashishi — relyefga to'lqin.
 */
const LINES = 19;
const STEP = 16;
const HILL_LIFE = 5;
const DEG = Math.PI / 180;

interface Hill {
  x: number;
  y: number;
  t0: number;
}

/** Tepalik balandligi: tez o'sadi (0.6 s da cho'qqi) va sekin pasayadi. */
const hillHeight = (age: number) => 170 * (age / 0.6) * Math.exp(1 - age / 0.6);

export const geoReliefEngine: EngineFactory = (random) => {
  let hills: Hill[] = [];
  let kick = 0;
  let kickVelocity = 0;
  let pointerHill = 0;
  let spin = 0;
  let spinSpeed = 0.25;
  let tilt = 0.35;
  let needle = -Math.PI / 2;
  /** Globusdagi «shaharlar»: kenglik va uzunlik (radian). */
  const cities = Array.from({ length: 22 }, () => ({
    lat: (random() * 140 - 70) * DEG,
    lon: random() * Math.PI * 2,
  }));
  let globe = { x: 0, y: 0, r: 0 };

  return {
    burst(x, y, t) {
      if (Math.hypot(x - globe.x, y - globe.y) < globe.r) {
        spinSpeed += x < globe.x ? -4 : 4;
        return;
      }
      hills.push({ x, y, t0: t });
    },
    pulse() {
      kickVelocity += 9;
      spinSpeed += 2.5;
    },
    frame({ ctx, t, dt, pointer, palette, intensity }) {
      hills = hills.filter((hill) => t - hill.t0 < HILL_LIFE);
      const rich = richness(intensity);
      kickVelocity += (-kick * 14 - kickVelocity * 3.2) * dt;
      kick += kickVelocity * dt;
      pointerHill += ((pointer.active ? 1 : 0) - pointerHill) * Math.min(1, dt * 3);

      // --- Izogipsalar. ---
      const amplitude = 18 + 26 * intensity;
      const lineY = (line: number, x: number) => {
        const base = ((line + 0.5) / LINES) * (H + 160) - 80;
        let y =
          base +
          Math.sin(x * 0.0042 + t * 0.35 + line * 0.55 + kick) * amplitude +
          Math.sin(x * 0.0091 - t * 0.22 + line * 0.9) * amplitude * 0.45;
        const lift = (cx: number, cy: number, height: number, spread: number) => {
          const dx = x - cx;
          const dy = base - cy;
          const fall = Math.exp(-(dx * dx) / (2 * spread * spread) - (dy * dy) / (2 * 150 * 150));
          y += (dy >= 0 ? 1 : -1) * height * fall;
        };
        if (pointerHill > 0.01) lift(pointer.x, pointer.y, 95 * pointerHill, 210);
        for (const hill of hills) lift(hill.x, hill.y, hillHeight(t - hill.t0), 240);
        return y;
      };
      const tracePath = (line: number) => {
        ctx.beginPath();
        for (let x = -STEP; x <= W + STEP; x += STEP) {
          const y = lineY(line, x);
          if (x === -STEP) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
      };
      for (let line = 0; line < LINES; line += 1) {
        tracePath(line);
        ctx.lineTo(W + STEP, H + 20);
        ctx.lineTo(-STEP, H + 20);
        ctx.closePath();
        ctx.fillStyle = rgba(palette.bg2, 0.07);
        ctx.fill();
        tracePath(line);
        const index = line % 5 === 2;
        ctx.strokeStyle = index
          ? rgba(palette.light, 0.2 + 0.12 * intensity)
          : rgba(palette.bg3, 0.75);
        ctx.lineWidth = index ? 4 : 2;
        ctx.stroke();
      }

      // Tepalik belgilari: urg'u rangidagi uchburchak (xaritadagi cho'qqi).
      const peak = (x: number, y: number, size: number, alpha: number) => {
        ctx.beginPath();
        ctx.moveTo(x, y - size);
        ctx.lineTo(x + size * 0.9, y + size * 0.6);
        ctx.lineTo(x - size * 0.9, y + size * 0.6);
        ctx.closePath();
        ctx.fillStyle = rgba(palette.pop, alpha);
        ctx.fill();
      };
      if (pointerHill > 0.05) peak(pointer.x, pointer.y, 16, 0.95 * pointerHill);
      for (const hill of hills) {
        const age = t - hill.t0;
        peak(hill.x, hill.y, 12 + hillHeight(age) * 0.12, 1 - age / HILL_LIFE);
      }

      // --- Globus: title'da o'ngda yirik, kontent slaydida o'ng pastki burchakda. ---
      globe = {
        x: lerp(W - 30, W * 0.79, rich),
        y: lerp(H - 10, H * 0.44, rich),
        r: lerp(230, 270, rich),
      };
      const overGlobe =
        pointer.active && Math.hypot(pointer.x - globe.x, pointer.y - globe.y) < globe.r * 1.3;
      const targetSpeed = overGlobe ? ((pointer.x - globe.x) / globe.r) * 2.2 : 0.25;
      const targetTilt = overGlobe ? 0.35 + ((pointer.y - globe.y) / globe.r) * 0.5 : 0.35;
      spinSpeed += (targetSpeed - spinSpeed) * Math.min(1, dt * 1.6);
      tilt += (targetTilt - tilt) * Math.min(1, dt * 2);
      spin += spinSpeed * dt;
      const project = (lat: number, lon: number) => {
        const x0 = Math.cos(lat) * Math.sin(lon + spin);
        const y0 = Math.sin(lat);
        const z0 = Math.cos(lat) * Math.cos(lon + spin);
        // Og'ish (x o'qi atrofida).
        const y = y0 * Math.cos(tilt) - z0 * Math.sin(tilt);
        const z = y0 * Math.sin(tilt) + z0 * Math.cos(tilt);
        return { x: globe.x + x0 * globe.r, y: globe.y - y * globe.r, z };
      };
      ctx.beginPath();
      ctx.arc(globe.x, globe.y, globe.r, 0, Math.PI * 2);
      ctx.fillStyle = rgba(palette.bg2, 0.9);
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = rgba(palette.light, overGlobe ? 0.6 : 0.3);
      ctx.stroke();
      const curve = (
        points: { x: number; y: number; z: number }[],
        color: string,
        width: number,
      ) => {
        ctx.beginPath();
        let drawing = false;
        for (const point of points) {
          if (point.z < 0) {
            drawing = false;
            continue;
          }
          if (drawing) ctx.lineTo(point.x, point.y);
          else ctx.moveTo(point.x, point.y);
          drawing = true;
        }
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.stroke();
      };
      for (let lon = 0; lon < 180; lon += 20) {
        const points = [];
        for (let lat = -90; lat <= 270; lat += 6) points.push(project(lat * DEG, lon * DEG));
        curve(points, rgba(palette.bg3, 0.95), 2);
      }
      for (let lat = -60; lat <= 60; lat += 20) {
        const points = [];
        for (let lon = 0; lon <= 360; lon += 6) points.push(project(lat * DEG, lon * DEG));
        curve(
          points,
          lat === 0 ? rgba(palette.pop, 0.8) : rgba(palette.bg3, 0.95),
          lat === 0 ? 4 : 2,
        );
      }
      for (const city of cities) {
        const point = project(city.lat, city.lon);
        if (point.z < 0.05) continue;
        ctx.beginPath();
        ctx.arc(point.x, point.y, 4 + 4 * point.z, 0, Math.PI * 2);
        ctx.fillStyle = rgba(palette.pop, 0.4 + 0.6 * point.z);
        ctx.fill();
      }

      // --- Kompas (faqat title/end): strelka kursorga buriladi. ---
      if (rich > 0.05) {
        const cx = 170;
        const cy = H - 170;
        const r = 92;
        const aim = pointer.active
          ? Math.atan2(pointer.y - cy, pointer.x - cx)
          : -Math.PI / 2 + Math.sin(t * 0.6) * 0.25;
        let delta = aim - needle;
        delta = Math.atan2(Math.sin(delta), Math.cos(delta));
        needle += delta * Math.min(1, dt * 4);
        ctx.save();
        ctx.globalAlpha = rich;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.strokeStyle = rgba(palette.light, 0.45);
        ctx.lineWidth = 4;
        ctx.stroke();
        star8Path(ctx, cx, cy, r * 0.8, -Math.PI / 2);
        ctx.strokeStyle = rgba(palette.bg3, 0.9);
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.translate(cx, cy);
        ctx.rotate(needle);
        ctx.beginPath();
        ctx.moveTo(r * 0.85, 0);
        ctx.lineTo(0, 12);
        ctx.lineTo(0, -12);
        ctx.closePath();
        ctx.fillStyle = rgba(palette.pop, 1);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-r * 0.85, 0);
        ctx.lineTo(0, 12);
        ctx.lineTo(0, -12);
        ctx.closePath();
        ctx.fillStyle = rgba(palette.light, 0.7);
        ctx.fill();
        ctx.restore();
      }
    },
  };
};
