/**
 * Fon rasmini yuklashga tayyorlash (brauzerda): 1920 × 1080 ichiga sig'diriladi (kattalashtirilmaydi,
 * kesilmaydi — `cover/contain` chizishda hal bo'ladi) va WebP ga siqiladi; shundan keyin mavjud
 * `admin/uploads/` (kind=image, ≤ 5 MB) orqali saqlanadi. Rasmning o'rtacha rangi ham hisoblanadi —
 * matn kontrasti shunga qarab tekshiriladi.
 */

export const BG_WIDTH = 1920;
export const BG_HEIGHT = 1080;
/** Siqishdan oldingi fayl chegarasi (MB) — brauzer xotirasini asrash uchun. */
export const BG_INPUT_MAX_MB = 15;
/** Serverdagi `ADMIN_UPLOAD_MAX_IMAGE_BYTES` (5 MB) dan sal past. */
export const BG_OUTPUT_MAX_BYTES = 4.5 * 1024 * 1024;
export const BG_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const BG_ACCEPT = BG_TYPES.join(",");
const QUALITIES = [0.86, 0.76, 0.66, 0.55];

export type BackgroundImageError = "unsupported" | "tooLarge" | "decode" | "compress";

export class BackgroundImageFailure extends Error {
  constructor(readonly code: BackgroundImageError) {
    super(code);
  }
}

/** `width × height` ni `maxWidth × maxHeight` ichiga nisbatni saqlab sig'diradi (kattalashtirmaydi). */
export function fitInside(
  width: number,
  height: number,
  maxWidth = BG_WIDTH,
  maxHeight = BG_HEIGHT,
): { width: number; height: number } {
  const scale = Math.min(1, maxWidth / width, maxHeight / height);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** Fayl turi va hajmini tekshiradi; xato bo'lsa kod, aks holda `null`. */
export function checkBackgroundFile(file: {
  type: string;
  size: number;
}): BackgroundImageError | null {
  if (!(BG_TYPES as readonly string[]).includes(file.type)) return "unsupported";
  if (file.size > BG_INPUT_MAX_MB * 1024 * 1024) return "tooLarge";
  return null;
}

/** Fayl nomidan xavfsiz `.webp` nomi. */
export const webpName = (name: string): string =>
  `${name.replace(/\.[^.]+$/, "").slice(0, 60) || "fon"}.webp`;

const toBlob = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality));

async function decode(
  file: File,
): Promise<{ source: CanvasImageSource; width: number; height: number }> {
  try {
    const bitmap = await createImageBitmap(file);
    return { source: bitmap, width: bitmap.width, height: bitmap.height };
  } catch {
    throw new BackgroundImageFailure("decode");
  }
}

/** Kichraytirilgan rasmdan o'rtacha rang (`#RRGGBB`). */
function meanColor(source: CanvasImageSource): string {
  const canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = 18;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return "#808080";
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  let r = 0;
  let g = 0;
  let b = 0;
  let count = 0;
  for (let i = 0; i < data.length; i += 4) {
    r += data[i]!;
    g += data[i + 1]!;
    b += data[i + 2]!;
    count += 1;
  }
  const hex = (sum: number) =>
    Math.round(sum / count)
      .toString(16)
      .padStart(2, "0");
  return `#${hex(r)}${hex(g)}${hex(b)}`.toUpperCase();
}

export interface PreparedBackground {
  file: File;
  /** Rasmning o'rtacha rangi `#RRGGBB`. */
  surface: string;
}

/** Rasmni tekshiradi, 1920 × 1080 ichiga sig'diradi va WebP ga siqadi; xatoda `BackgroundImageFailure`. */
export async function prepareBackgroundImage(file: File): Promise<PreparedBackground> {
  const problem = checkBackgroundFile(file);
  if (problem) throw new BackgroundImageFailure(problem);
  const image = await decode(file);
  const size = fitInside(image.width, image.height);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d");
  if (!context) throw new BackgroundImageFailure("compress");
  context.drawImage(image.source, 0, 0, size.width, size.height);
  const surface = meanColor(canvas);
  for (const quality of QUALITIES) {
    const blob = await toBlob(canvas, quality);
    if (blob && blob.type === "image/webp" && blob.size <= BG_OUTPUT_MAX_BYTES) {
      return { file: new File([blob], webpName(file.name), { type: "image/webp" }), surface };
    }
  }
  throw new BackgroundImageFailure("compress");
}
