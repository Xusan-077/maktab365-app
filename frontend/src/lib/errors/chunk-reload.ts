/**
 * Yangi deploy'dan keyin eski sahifa o'chirilgan `/_next/static` bo'lagini so'rasa, brauzer
 * `ChunkLoadError` beradi va xato oynasi chiqadi. «Qayta urinish» bu holatda yordam bermaydi —
 * yangi HTML kerak. Shuning uchun sahifani bir marta o'zi qayta yuklaymiz (cheksiz aylanmaslik
 * uchun sessionStorage'dagi vaqt bilan cheklanadi).
 */
const CHUNK_ERROR =
  /failed to load chunk|loading chunk [\w-]+ failed|loading css chunk|importing a module script failed|error loading dynamically imported module|failed to fetch dynamically imported module/i;

const STORAGE_KEY = "m365:chunk-reload-at";
const RELOAD_GUARD_MS = 30_000;

export function isChunkLoadError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const { name, message } = error as { name?: unknown; message?: unknown };
  if (name === "ChunkLoadError") return true;
  return typeof message === "string" && CHUNK_ERROR.test(message);
}

type ReloadDeps = {
  storage?: Pick<Storage, "getItem" | "setItem"> | null;
  now?: () => number;
  reload?: () => void;
};

/** Bo'lak xatosi bo'lsa va oxirgi 30 soniyada qayta yuklanmagan bo'lsa — sahifani qayta yuklaydi. */
export function reloadOnChunkError(error: unknown, deps: ReloadDeps = {}): boolean {
  if (!isChunkLoadError(error)) return false;
  const now = (deps.now ?? Date.now)();
  let storage = deps.storage;
  if (storage === undefined) {
    try {
      storage = window.sessionStorage;
    } catch {
      storage = null;
    }
  }
  try {
    const last = Number(storage?.getItem(STORAGE_KEY) ?? 0);
    if (now - last < RELOAD_GUARD_MS) return false;
    storage?.setItem(STORAGE_KEY, String(now));
  } catch {
    // sessionStorage yopiq (maxfiy rejim) — baribir bir marta qayta yuklaymiz.
  }
  (deps.reload ?? (() => window.location.reload()))();
  return true;
}
