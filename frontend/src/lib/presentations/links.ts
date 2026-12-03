/**
 * Slayd havolalari (`practice_link`, `next_topic_link`). Backend faqat sayt yo'li yoki `https://`
 * qabul qiladi; bu yerda ham qayta tekshiriladi (eski/qo'lda kiritilgan ma'lumot uchun).
 * `/\…` taqiqlangan: brauzer uni `//…` (boshqa domen) deb o'qiydi.
 */

export type SafeLink = { kind: "internal"; href: string } | { kind: "external"; href: string };

export function safeLink(raw: string | null | undefined): SafeLink | null {
  const value = raw?.trim();
  if (!value || /[\s\\<>"']/.test(value)) return null;
  if (value.startsWith("/")) {
    return value.startsWith("//") ? null : { kind: "internal", href: value };
  }
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? { kind: "external", href: url.href } : null;
  } catch {
    return null;
  }
}
