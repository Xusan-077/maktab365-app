/* eslint-disable no-console -- CLI skript: jarayon chiqishi kerak */
/**
 * Bosh sahifa hero'si uchun muqovalar va osmon fonini yig'adi.
 *
 *   npm run hero:build           (yangi kitob qo'shilganda qayta ishga tushiring)
 *
 * 7–11-sinf darsliklaridan 24 ta muqova olinadi (sinflar bo'yicha teng, aralash tartibda),
 * har biri 432×768 (9:16) WebP: markazda faqat asl muqova (shaffof fon, yumaloq burchak).
 * Natija: public/hero/covers/*.webp, public/hero/sky.webp, src/lib/hero-covers.ts.
 */
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const API =
  process.env.API_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  "https://maktab365-app-production.up.railway.app";
const GRADES = [7, 8, 9, 10, 11];
const TOTAL = 24;
const W = 432;
const H = 768;
const MAX_BYTES = 50 * 1024;
const CORNER = 14;

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT_DIR = path.join(ROOT, "public/hero/covers");

interface ApiBook {
  id: string;
  slug: string;
  subject: string;
  grade: number;
  cover: string | null;
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return (await res.json()) as T;
}

async function getBytes(url: string): Promise<Buffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

async function gradeBooks(grade: number): Promise<ApiBook[]> {
  const url = `${API}/api/v1/pdf-books/?grade=${grade}&kind=book&page_size=100`;
  const page = await getJson<{ results: ApiBook[] }>(url);
  return page.results.sort((a, b) => a.slug.localeCompare(b.slug));
}

/** `cover` bo'lsa shu, aks holda o'qish oynasidagi 1-bet WebP. */
async function coverBytes(book: ApiBook): Promise<Buffer | null> {
  if (book.cover) return getBytes(book.cover);
  const detail = await getJson<{ page_images: { base_url: string } | null }>(
    `${API}/api/v1/pdf-books/${book.id}/`,
  );
  if (!detail.page_images) return null;
  return getBytes(`${detail.page_images.base_url.replace(/\/?$/, "/")}1-1200.webp`);
}

/** Har fandan bittadan (takrorlanmasin), tartibi sinfga qarab siljitiladi; fan yetmasa qolganlari. */
function diverse(books: ApiBook[], shift: number): ApiBook[] {
  const firstOfSubject = new Map<string, ApiBook>();
  for (const book of books)
    if (!firstOfSubject.has(book.subject)) firstOfSubject.set(book.subject, book);
  const unique = [...firstOfSubject.values()];
  const offset = unique.length ? (shift * 3) % unique.length : 0;
  const rotated = [...unique.slice(offset), ...unique.slice(0, offset)];
  return [...rotated, ...books.filter((book) => !rotated.includes(book))];
}

/** Har sinfdan teng miqdor; qoldiq (TOTAL % 5) birinchi sinflarga. */
function pick(byGrade: Map<number, ApiBook[]>): Map<number, ApiBook[]> {
  const picked = new Map<number, ApiBook[]>();
  GRADES.forEach((grade, index) => {
    const quota = Math.floor(TOTAL / GRADES.length) + (index < TOTAL % GRADES.length ? 1 : 0);
    picked.set(grade, diverse(byGrade.get(grade) ?? [], index).slice(0, quota));
  });
  return picked;
}

/** 7,8,9,10,11,7,8,… tartibida. */
function interleave(picked: Map<number, ApiBook[]>): ApiBook[] {
  const out: ApiBook[] = [];
  for (let round = 0; out.length < TOTAL; round++) {
    const before = out.length;
    for (const grade of GRADES) {
      const book = picked.get(grade)?.[round];
      if (book) out.push(book);
    }
    if (out.length === before) break;
  }
  return out;
}

/** Faqat muqovaning o'zi: 432×768 shaffof kadrda markazda, yumaloq burchak bilan (fon yo'q). */
async function compose(source: Buffer): Promise<Buffer> {
  const resized = await sharp(source).resize(W, H, { fit: "inside" }).toBuffer();
  const { width = W, height = H } = await sharp(resized).metadata();
  const mask = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="${width}" height="${height}" rx="${CORNER}"/></svg>`,
  );
  const front = await sharp(resized)
    .ensureAlpha()
    .composite([{ input: mask, blend: "dest-in" }])
    .toBuffer();
  const base = sharp({
    create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  }).composite([{ input: front, gravity: "centre" }]);
  for (let quality = 85; quality >= 40; quality -= 10) {
    const out = await base.clone().webp({ quality, effort: 5, alphaQuality: 90 }).toBuffer();
    if (out.length <= MAX_BYTES || quality <= 40) return out;
  }
  throw new Error("unreachable");
}

async function buildSky(): Promise<void> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#8fc3f2"/>
      <stop offset="0.45" stop-color="#e9b7d6"/>
      <stop offset="0.78" stop-color="#f6a65f"/>
      <stop offset="1" stop-color="#f08a3c"/>
    </linearGradient>
    <radialGradient id="s" cx="0.5" cy="0.86" r="0.45">
      <stop offset="0" stop-color="#fff2c4" stop-opacity="0.95"/>
      <stop offset="0.35" stop-color="#ffd089" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#ffd089" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1920" height="1080" fill="url(#g)"/>
  <rect width="1920" height="1080" fill="url(#s)"/>
</svg>`;
  const out = await sharp(Buffer.from(svg)).webp({ quality: 80 }).toBuffer();
  await mkdir(path.join(ROOT, "public/hero"), { recursive: true });
  await writeFile(path.join(ROOT, "public/hero/sky.webp"), out);
  console.log(`sky.webp ${(out.length / 1024).toFixed(0)} KB`);
}

async function main(): Promise<void> {
  const byGrade = new Map<number, ApiBook[]>();
  for (const grade of GRADES) byGrade.set(grade, await gradeBooks(grade));
  const books = interleave(pick(byGrade));
  if (books.length < 16) throw new Error(`Muqova yetarli emas: ${books.length} (kamida 16 kerak)`);

  await rm(OUT_DIR, { recursive: true, force: true });
  await mkdir(OUT_DIR, { recursive: true });

  const files: string[] = [];
  for (const book of books) {
    const source = await coverBytes(book);
    if (!source) {
      console.warn(`o'tkazib yuborildi (muqova yo'q): ${book.slug}`);
      continue;
    }
    const name = `${String(files.length + 1).padStart(2, "0")}-${book.slug}.webp`;
    const out = await compose(source);
    await writeFile(path.join(OUT_DIR, name), out);
    files.push(name);
    console.log(`${name} ${(out.length / 1024).toFixed(0)} KB`);
  }

  const covers = files.map((file) => `  "/hero/covers/${file}",`).join("\n");
  const slugs = files
    .map((file) => `  "${file.replace(/^\d+-/, "").replace(/\.webp$/, "")}",`)
    .join("\n");
  await writeFile(
    path.join(ROOT, "src/lib/hero-covers.ts"),
    `// Avtomatik yaratilgan: \`npm run hero:build\`. Qo'lda tahrirlamang.\nexport const HERO_COVERS: string[] = [\n${covers}\n];\n\n/** \`HERO_COVERS\` bilan bir xil tartibdagi kitoblar (bosh sahifa karuseli ham shularni ko'rsatadi). */\nexport const HERO_BOOK_SLUGS: string[] = [\n${slugs}\n];\n`,
  );
  await buildSky();
  console.log(`${files.length} ta muqova tayyor`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
