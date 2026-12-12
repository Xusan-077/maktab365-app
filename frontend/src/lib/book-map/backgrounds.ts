/**
 * Xarita foni: fanning o'z rasmi (`public/map-bg/<slug>.webp`, slug shu ro'yxatda bo'lsa),
 * aks holda umumiy `default.webp`. Promptlar — `brand/map-backgrounds/PROMPTS.md`.
 */
const WITH_BACKGROUND = new Set<string>([]);

export const mapBackground = (subject: string): string =>
  `/map-bg/${WITH_BACKGROUND.has(subject) ? subject : "default"}.webp`;
