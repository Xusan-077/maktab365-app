import type { components } from "@/lib/api/schema";

export type SiteSettings = components["schemas"]["SiteSettings"];
export type SiteSettingsPatch = components["schemas"]["PatchedSiteSettingsRequest"];
export type Season = SiteSettings["current_season"];
export type SeasonChoice = SiteSettings["season"];

export const SEASONS = ["winter", "spring", "summer", "autumn"] as const satisfies Season[];
export const SEASON_CHOICES = ["auto", ...SEASONS] as const satisfies SeasonChoice[];

/** Toshkent UTC+5 (yozgi vaqt yo'q). */
const TASHKENT_OFFSET_MS = 5 * 60 * 60_000;

const tashkent = (date: Date) => new Date(date.getTime() + TASHKENT_OFFSET_MS);

/** Toshkent oyi bo'yicha: 12, 1, 2 — qish; 3–5 — bahor; 6–8 — yoz; 9–11 — kuz (backend `season_at` bilan bir xil). */
export function seasonAt(date: Date): Season {
  const month = tashkent(date).getUTCMonth() + 1;
  return SEASONS[Math.floor((month % 12) / 3)];
}

export type Holiday = "new-year" | "navruz" | "knowledge-day";

/**
 * Mavsum ichidagi bayram (Toshkent sanasi): yangi yil 20.12–10.01, Navro'z 18–24.03, Bilimlar kuni
 * 1–7.09. Faqat o'z mavsumining dizaynida.
 */
export function holidayAt(season: Season, date: Date): Holiday | null {
  const local = tashkent(date);
  const day = (local.getUTCMonth() + 1) * 100 + local.getUTCDate();
  if (season === "winter" && (day >= 1220 || day <= 110)) return "new-year";
  if (season === "spring" && day >= 318 && day <= 324) return "navruz";
  if (season === "autumn" && day >= 901 && day <= 907) return "knowledge-day";
  return null;
}
