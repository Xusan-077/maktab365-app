"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { Holiday, Season } from "@/lib/season/season";

/**
 * Dekor qayerda chiziladi: `full` — ochiq sayt; `states` — kabinet (faqat yuklanish va bo'sh holat);
 * `plain` — kitob o'qish, test va o'yin (faqat logo va rang).
 */
export type SeasonZoneName = "full" | "states" | "plain";

export interface SeasonDecorState {
  season: Season;
  holiday: Holiday | null;
  zone: SeasonZoneName;
}

const SeasonContext = createContext<SeasonDecorState | null>(null);

/** `season={null}` — mavsum bezagi umuman yo'q (admin panel). */
export function SeasonProvider({
  season,
  holiday = null,
  zone = "plain",
  children,
}: {
  season: Season | null;
  holiday?: Holiday | null;
  zone?: SeasonZoneName;
  children: ReactNode;
}) {
  const value = useMemo(() => season && { season, holiday, zone }, [season, holiday, zone]);
  return <SeasonContext value={value}>{children}</SeasonContext>;
}

/** Tashqi provayder mavsumini saqlab, faqat hududni almashtiradi. */
export function SeasonZone({ zone, children }: { zone: SeasonZoneName; children: ReactNode }) {
  const outer = useContext(SeasonContext);
  return (
    <SeasonProvider season={outer?.season ?? null} holiday={outer?.holiday} zone={zone}>
      {children}
    </SeasonProvider>
  );
}

export const useSeasonDecor = () => useContext(SeasonContext);
