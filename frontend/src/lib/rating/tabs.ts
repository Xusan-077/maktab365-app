import type { LeadersScope } from "./api";

/** Reyting sahifasi tablari va doiralari. URL: `?bolim=maktab|bellashuv&doira=viloyat|tuman|sinf`. */
export const RATING_TABS = ["global", "school", "contest"] as const;
export type RatingTab = (typeof RATING_TABS)[number];

export const TAB_SCOPES = {
  global: ["country", "region", "district"],
  school: ["school", "class"],
} as const satisfies Partial<Record<RatingTab, readonly LeadersScope[]>>;

const TAB_SLUGS: Record<RatingTab, string> = { global: "", school: "maktab", contest: "bellashuv" };
const SCOPE_SLUGS: Record<LeadersScope, string> = {
  country: "",
  region: "viloyat",
  district: "tuman",
  school: "",
  class: "sinf",
};

export interface RatingState {
  tab: RatingTab;
  /** «Bellashuv»da yo'q. */
  scope: LeadersScope | null;
}

/** Noma'lum qiymat — tabning birinchi doirasi. */
export function ratingState(search: URLSearchParams): RatingState {
  const tab = RATING_TABS.find((id) => TAB_SLUGS[id] && TAB_SLUGS[id] === search.get("bolim"));
  if (tab === "contest") return { tab, scope: null };
  const id = tab ?? "global";
  const scopes: readonly LeadersScope[] = TAB_SCOPES[id];
  const slug = search.get("doira");
  return {
    tab: id,
    scope: scopes.find((s) => SCOPE_SLUGS[s] && SCOPE_SLUGS[s] === slug) ?? scopes[0]!,
  };
}

/** Yangi holat uchun so'rov: davr saqlanadi, «Bellashuv»ning bosqichlari faqat o'zida qoladi. */
export function ratingQuery(search: URLSearchParams, next: RatingState): URLSearchParams {
  const query = new URLSearchParams();
  if (next.tab === "contest") {
    for (const [name, value] of search) if (name !== "doira") query.set(name, value);
  } else if (search.get("davr")) {
    query.set("davr", search.get("davr")!);
  }
  if (TAB_SLUGS[next.tab]) query.set("bolim", TAB_SLUGS[next.tab]);
  else query.delete("bolim");
  if (next.scope && SCOPE_SLUGS[next.scope]) query.set("doira", SCOPE_SLUGS[next.scope]);
  return query;
}
