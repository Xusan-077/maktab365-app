/**
 * Ko'rgich ↔ iframe'dagi HTML taqdimot protokoli (`postMessage`). Admin yuklagan taqdimot
 * `sandbox` iframe'da (origin `null`) ochiladi, shuning uchun ikki tomon ham originni emas, xabar
 * manbasini (`event.source`) tekshiradi; xabarlarda maxfiy narsa yo'q (`targetOrigin: "*"`).
 * Ko'rgich → taqdimot: `go`. Taqdimot → ko'rgich: `ready` (slaydlar soni), `index` (joriy slayd),
 * `key` (iframe fokusda bosilgan boshqaruv tugmasi — ko'rgich o'zi bajaradi).
 * HTML tomoni `?embed=1` rejimida shu xabarlarni qo'llab-quvvatlashi kerak.
 */

export type EmbedToDeck = { type: "pd-go"; index: number };
export type EmbedFromDeck =
  | { type: "pd-ready"; count: number }
  | { type: "pd-index"; index: number }
  | { type: "pd-key"; key: string };

export function embedSrc(src: string): string {
  return `${src}${src.includes("?") ? "&" : "?"}embed=1`;
}

export function parseDeckMessage(data: unknown): EmbedFromDeck | null {
  if (typeof data !== "object" || data === null) return null;
  const message = data as Record<string, unknown>;
  if (message.type === "pd-ready" && Number.isInteger(message.count)) {
    return { type: "pd-ready", count: message.count as number };
  }
  if (message.type === "pd-index" && Number.isInteger(message.index)) {
    return { type: "pd-index", index: message.index as number };
  }
  if (message.type === "pd-key" && typeof message.key === "string") {
    return { type: "pd-key", key: message.key };
  }
  return null;
}
