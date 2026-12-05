import type { GameTopicKind } from "./types";

type Raw = { get(name: string): string | null };

/**
 * `/admin/oyinlar` filtrlari: URL'da
 * `?q=&sinf=&fan=<slug>&tur=darslik|erkin&holat=oynaladi|savol-kerak|yashirin|nashrsiz&sahifa=`.
 */
export interface GameTopicListParams {
  search?: string;
  grade?: number;
  subject?: string;
  kind?: GameTopicKind;
  status?: TopicReadinessState;
  page?: number;
}

const KIND_TO_URL: Record<GameTopicKind, string> = { textbook: "darslik", free: "erkin" };

const STATUS_TO_URL: Record<TopicReadinessState, string> = {
  playable: "oynaladi",
  needs: "savol-kerak",
  hidden: "yashirin",
  unpublished: "nashrsiz",
};

export const TOPIC_STATUSES = Object.keys(STATUS_TO_URL) as TopicReadinessState[];

const SLUG = /^[a-z0-9-]{1,80}$/;

function positiveInt(value: string | null): number | undefined {
  if (!value || !/^\d+$/.test(value)) return undefined;
  const n = Number(value);
  return n >= 1 ? n : undefined;
}

export function parseGameTopicParams(params: Raw): GameTopicListParams {
  const grade = positiveInt(params.get("sinf"));
  const kindRaw = params.get("tur");
  const kind = (Object.keys(KIND_TO_URL) as GameTopicKind[]).find(
    (key) => KIND_TO_URL[key] === kindRaw,
  );
  const statusRaw = params.get("holat");
  const subject = params.get("fan") ?? "";
  return {
    search: params.get("q")?.trim() || undefined,
    grade: grade !== undefined && grade <= 11 ? grade : undefined,
    subject: SLUG.test(subject) ? subject : undefined,
    kind,
    status: TOPIC_STATUSES.find((key) => STATUS_TO_URL[key] === statusRaw),
    page: positiveInt(params.get("sahifa")),
  };
}

/** So'rov → URL query (kanonik tartib; bo'sh qiymatlar va 1-sahifa yozilmaydi). */
export function serializeGameTopicParams(params: GameTopicListParams): string {
  const query = new URLSearchParams();
  if (params.search) query.set("q", params.search);
  if (params.grade) query.set("sinf", String(params.grade));
  if (params.subject) query.set("fan", params.subject);
  if (params.kind) query.set("tur", KIND_TO_URL[params.kind]);
  if (params.status) query.set("holat", STATUS_TO_URL[params.status]);
  if (params.page && params.page > 1) query.set("sahifa", String(params.page));
  return query.toString();
}

/** Filtr o'zgarganda sahifa 1 ga qaytadi (`patch.page` berilmasa). */
export function withGameTopicFilter(
  params: GameTopicListParams,
  patch: Partial<GameTopicListParams>,
): GameTopicListParams {
  return { ...params, ...patch, page: patch.page };
}

/** O'ynash uchun kerakli faol savollar soni (backend `GAMES_MIN_QUESTIONS`). */
export const PLAYABLE_MIN = 8;

export type TopicReadinessState = "playable" | "needs" | "hidden" | "unpublished";

/**
 * Mavzu holati ro'yxat va sahifadagi o'lchagich uchun: `filled` — 0..8 segment,
 * `missing` — o'ynash uchun yana nechta faol savol kerak.
 */
export function topicReadiness(topic: {
  kind: GameTopicKind;
  is_active: boolean;
  active_question_count: number;
  playable: boolean;
}): { state: TopicReadinessState; filled: number; missing: number } {
  const filled = Math.min(topic.active_question_count, PLAYABLE_MIN);
  const missing = PLAYABLE_MIN - filled;
  if (topic.playable) return { state: "playable", filled, missing: 0 };
  if (topic.kind === "free" && !topic.is_active) return { state: "hidden", filled, missing };
  if (missing > 0) return { state: "needs", filled, missing };
  return { state: "unpublished", filled, missing };
}

/** `/admin/oyinlar` bo'limi: standart — dashboard, mavzular ro'yxati `?bolim=mavzular` yoki filtr bilan. */
export const TOPICS_SECTION = "bolim=mavzular";

export type GamesAdminSection = "dashboard" | "topics";

export function gamesAdminSection(params: Raw): GamesAdminSection {
  if (params.get("bolim") === "mavzular") return "topics";
  return serializeGameTopicParams(parseGameTopicParams(params)) ? "topics" : "dashboard";
}

/** Mavzular ro'yxati manzili: filtrsiz bo'lsa ham ro'yxatda qolishi uchun `?bolim=mavzular`. */
export function gameTopicsListHref(pathname: string, params: GameTopicListParams): string {
  return `${pathname}?${serializeGameTopicParams(params) || TOPICS_SECTION}`;
}
