import { cacheLife, cacheTag } from "next/cache";
import { createHttpClient } from "@/lib/api/http-client";
import { SiteSettingsApi } from "./api";
import { holidayAt, seasonAt, type Holiday, type Season } from "./season";

/** Ildiz layout shuni kutadi: backend osilib qolsa sahifa uzoq to'xtab turmasin. */
const TIMEOUT_MS = 3_000;

export interface SiteSeason {
  season: Season;
  effects: boolean;
  holiday: Holiday | null;
}

/** Saytning hozirgi mavsumi (60 s kesh, `site-settings` tegi); API ishlamasa — oy bo'yicha. */
export async function getSiteSeason(): Promise<SiteSeason> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 60, expire: 3600 });
  cacheTag("site-settings");
  const now = new Date();
  const withHoliday = (season: Season, effects: boolean) => ({
    season,
    effects,
    holiday: holidayAt(season, now),
  });
  try {
    const settings = await new SiteSettingsApi(createHttpClient({ timeoutMs: TIMEOUT_MS })).get();
    return withHoliday(settings.current_season, settings.effects_enabled);
  } catch {
    return withHoliday(seasonAt(now), true);
  }
}
