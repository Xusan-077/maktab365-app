import type { Season } from "./season";

/** Mavsumiy favicon: `public/icon-<mavsum>.svg`. */
export const seasonIcon = (season: Season): string => `/icon-${season}.svg`;
