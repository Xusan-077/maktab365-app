/**
 * `?qaytish=` qiymatini xavfsiz qaytish manziliga aylantiradi: faqat admin ichidagi nisbiy yo'l
 * (`/admin`, `/admin/...`, `/admin?...`). Tashqi URL, `//host`, `/\host` va boshqa bo'limlar — `fallback`.
 */
export function safeAdminReturn(raw: string | null | undefined, fallback: string): string {
  if (!raw) return fallback;
  if (!/^\/admin(?:[/?#]|$)/.test(raw)) return fallback;
  if (raw.includes("\\") || raw.includes("//")) return fallback;
  return raw;
}
