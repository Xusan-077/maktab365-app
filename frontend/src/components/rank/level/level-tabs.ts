/** Daraja sahifasining tablari va ularning URL qiymati (`?bolim=`). */
export const LEVEL_TABS = ["overview", "levels", "badges", "rules"] as const;
export type LevelTab = (typeof LEVEL_TABS)[number];

const SLUGS: Record<LevelTab, string> = {
  overview: "umumiy",
  levels: "darajalar",
  badges: "unvonlar",
  rules: "xp",
};

export const tabSlug = (tab: LevelTab) => SLUGS[tab];

/** Noma'lum yoki bo'sh qiymat — «Umumiy». */
export function tabFromSlug(slug: string | null): LevelTab {
  return LEVEL_TABS.find((tab) => SLUGS[tab] === slug) ?? "overview";
}
