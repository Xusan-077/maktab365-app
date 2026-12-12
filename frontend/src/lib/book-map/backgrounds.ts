/**
 * Xarita foni rasmi bor fanlar (slug): fayl `public/map-bg/<slug>.webp`.
 * Promptlar — `brand/map-backgrounds/PROMPTS.md`. Ro'yxatda yo'q fan rel'yef chiziqli fon oladi.
 */
const WITH_BACKGROUND = new Set<string>([]);

export const mapBackground = (subject: string): string | null =>
  WITH_BACKGROUND.has(subject) ? `/map-bg/${subject}.webp` : null;
